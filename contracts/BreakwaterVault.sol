// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface IUniswapV3Pool {
    function slot0()
        external
        view
        returns (
            uint160 sqrtPriceX96,
            int24 tick,
            uint16 observationIndex,
            uint16 observationCardinality,
            uint16 observationCardinalityNext,
            uint8 feeProtocol,
            bool unlocked
        );

    function liquidity() external view returns (uint128);
}

/// @title BreakwaterVault
/// @notice Deterministic on-chain guardrail vault for AI-steered HSKSwap V3 liquidity management.
///         AI proposes regimes; Solidity enforces slippage, CEX-DEX divergence breakers,
///         cooldowns, 1-click USDT unwind, and 6-decimal integer reconciliation receipts.
contract BreakwaterVault {
    enum Regime {
        CALM,
        ELEVATED,
        SHOCK
    }

    struct Policy {
        uint16 maxSlippageBps;              // e.g. 50 = 0.50% (hard cap <= 500)
        uint16 divergenceCircuitBreakerBps; // e.g. 75 = 0.75% (bounds 10..2000)
        uint32 cooldownSeconds;             // e.g. 60s (hard cap <= 3600)
        int24 minRangeHalfWidthTicks;       // e.g. 60 ticks (~0.6%)
        int24 maxRangeHalfWidthTicks;       // e.g. 1200 ticks (~12%)
    }

    struct Position {
        Regime regime;
        bool inPool;
        int24 tickLower;
        int24 tickUpper;
        uint128 liquidityUnits;
        uint256 whskBalance18;    // 18-decimal WHSK inventory
        uint256 usdtBalance6;     // 6-decimal USDT inventory
        uint256 feesEarnedUsdt6;  // cumulative 6-decimal USDT fees harvested
        uint256 lvrSavedUsdt6;    // cumulative 6-decimal USDT LVR avoided by shock exits
        uint64 lastRebalanceAt;
    }

    address public owner;
    address public operator;
    address public immutable targetPool;

    Policy public policy;
    Position public position;

    uint256 public nonce;
    bytes32 public lastReconciliationHash;
    uint256 private _locked = 1;

    int24 public constant MIN_TICK = -887272;
    int24 public constant MAX_TICK = 887272;

    error Unauthorized();
    error Reentrant();
    error InvalidPolicy();
    error CooldownActive(uint64 nextAllowedAt);
    error SlippageExceeded(uint16 requestedBps, uint16 maxBps);
    error DivergenceBreakerTripped(uint16 divergenceBps, uint16 breakerBps);
    error RangeOutOfBounds(int24 halfWidth, int24 minHalf, int24 maxHalf);
    error TickOutOfBounds(int24 tickLower, int24 tickUpper);
    error AlreadyExited();
    error ZeroAmount();

    event PolicyUpdated(
        uint16 maxSlippageBps,
        uint16 divergenceCircuitBreakerBps,
        uint32 cooldownSeconds,
        int24 minRangeHalfWidthTicks,
        int24 maxRangeHalfWidthTicks
    );

    event CalmRangeDeployed(
        uint256 indexed nonce,
        int24 tickLower,
        int24 tickUpper,
        uint128 liquidityUnits,
        uint256 feeDeltaUsdt6,
        uint16 divergenceBps,
        bytes32 reasonHash,
        bytes32 reconciliationHash
    );

    event ShockExitExecuted(
        uint256 indexed nonce,
        bool emergency,
        uint256 usdtRecovered6,
        uint256 lvrSavedDeltaUsdt6,
        uint16 divergenceBps,
        bytes32 reasonHash,
        bytes32 reconciliationHash
    );

    event InventoryDeposited(address indexed sender, uint256 whskAmount18, uint256 usdtAmount6);
    event OperatorUpdated(address indexed previousOperator, address indexed newOperator);

    modifier onlyOwner() {
        if (msg.sender != owner) revert Unauthorized();
        _;
    }

    modifier onlyAuthorized() {
        if (msg.sender != owner && msg.sender != operator) revert Unauthorized();
        _;
    }

    modifier nonReentrant() {
        if (_locked != 1) revert Reentrant();
        _locked = 2;
        _;
        _locked = 1;
    }

    constructor(
        address _targetPool,
        address _operator,
        uint256 _initialWhsk18,
        uint256 _initialUsdt6
    ) {
        owner = msg.sender;
        operator = _operator == address(0) ? msg.sender : _operator;
        targetPool = _targetPool;

        policy = Policy({
            maxSlippageBps: 50,
            divergenceCircuitBreakerBps: 75,
            cooldownSeconds: 60,
            minRangeHalfWidthTicks: 60,
            maxRangeHalfWidthTicks: 1200
        });

        position = Position({
            regime: Regime.CALM,
            inPool: false,
            tickLower: 0,
            tickUpper: 0,
            liquidityUnits: 0,
            whskBalance18: _initialWhsk18,
            usdtBalance6: _initialUsdt6,
            feesEarnedUsdt6: 0,
            lvrSavedUsdt6: 0,
            lastRebalanceAt: 0
        });

        lastReconciliationHash = _computeReceipt(bytes32("GENESIS"));
    }

    /// @notice Reads live spot tick and active liquidity from the HSKSwap V3 pool on-chain.
    function readPoolState() external view returns (uint160 sqrtPriceX96, int24 tick, uint128 poolLiquidity) {
        (sqrtPriceX96, tick, , , , , ) = IUniswapV3Pool(targetPool).slot0();
        poolLiquidity = IUniswapV3Pool(targetPool).liquidity();
    }

    function setOperator(address newOperator) external onlyOwner {
        if (newOperator == address(0)) revert InvalidPolicy();
        emit OperatorUpdated(operator, newOperator);
        operator = newOperator;
    }

    function updatePolicy(
        uint16 maxSlippageBps,
        uint16 divergenceCircuitBreakerBps,
        uint32 cooldownSeconds,
        int24 minRangeHalfWidthTicks,
        int24 maxRangeHalfWidthTicks
    ) external onlyAuthorized {
        if (
            maxSlippageBps == 0 ||
            maxSlippageBps > 500 ||
            divergenceCircuitBreakerBps < 10 ||
            divergenceCircuitBreakerBps > 2000 ||
            cooldownSeconds > 3600 ||
            minRangeHalfWidthTicks < 10 ||
            maxRangeHalfWidthTicks <= minRangeHalfWidthTicks ||
            maxRangeHalfWidthTicks > 20000
        ) revert InvalidPolicy();

        policy = Policy({
            maxSlippageBps: maxSlippageBps,
            divergenceCircuitBreakerBps: divergenceCircuitBreakerBps,
            cooldownSeconds: cooldownSeconds,
            minRangeHalfWidthTicks: minRangeHalfWidthTicks,
            maxRangeHalfWidthTicks: maxRangeHalfWidthTicks
        });

        emit PolicyUpdated(
            maxSlippageBps,
            divergenceCircuitBreakerBps,
            cooldownSeconds,
            minRangeHalfWidthTicks,
            maxRangeHalfWidthTicks
        );
    }

    /// @notice Records vault inventory top-up (shortcut: accounting-only vault, wire ERC20 safeTransferFrom when integrating live NFPM minting).
    function depositInventory(uint256 whskAmount18, uint256 usdtAmount6) external onlyOwner {
        if (whskAmount18 == 0 && usdtAmount6 == 0) revert ZeroAmount();
        position.whskBalance18 += whskAmount18;
        position.usdtBalance6 += usdtAmount6;
        emit InventoryDeposited(msg.sender, whskAmount18, usdtAmount6);
    }

    /// @notice 50% ACCELERATOR: Tightens concentrated V3 range in CALM/ELEVATED markets under strict on-chain bounds.
    function deployCalmRange(
        int24 centerTick,
        int24 halfWidthTicks,
        uint128 liquidityUnits,
        uint16 divergenceBps,
        uint16 expectedSlippageBps,
        uint256 feeDeltaUsdt6,
        bytes32 reasonHash
    ) external onlyAuthorized nonReentrant returns (bytes32 receiptHash) {
        if (position.lastRebalanceAt != 0 && block.timestamp < uint256(position.lastRebalanceAt) + policy.cooldownSeconds) {
            revert CooldownActive(uint64(uint256(position.lastRebalanceAt) + policy.cooldownSeconds));
        }
        if (expectedSlippageBps > policy.maxSlippageBps) {
            revert SlippageExceeded(expectedSlippageBps, policy.maxSlippageBps);
        }
        if (divergenceBps > policy.divergenceCircuitBreakerBps) {
            revert DivergenceBreakerTripped(divergenceBps, policy.divergenceCircuitBreakerBps);
        }
        if (halfWidthTicks < policy.minRangeHalfWidthTicks || halfWidthTicks > policy.maxRangeHalfWidthTicks) {
            revert RangeOutOfBounds(halfWidthTicks, policy.minRangeHalfWidthTicks, policy.maxRangeHalfWidthTicks);
        }
        if (liquidityUnits == 0 || (position.whskBalance18 == 0 && position.usdtBalance6 == 0)) revert ZeroAmount();
        int256 lowerCheck = int256(centerTick) - int256(halfWidthTicks);
        int256 upperCheck = int256(centerTick) + int256(halfWidthTicks);
        if (lowerCheck < int256(MIN_TICK) || upperCheck > int256(MAX_TICK)) {
            revert TickOutOfBounds(int24(lowerCheck), int24(upperCheck));
        }

        nonce += 1;
        position.regime = divergenceBps > (policy.divergenceCircuitBreakerBps / 2) ? Regime.ELEVATED : Regime.CALM;
        position.inPool = true;
        position.tickLower = centerTick - halfWidthTicks;
        position.tickUpper = centerTick + halfWidthTicks;
        position.liquidityUnits = liquidityUnits;
        position.feesEarnedUsdt6 += feeDeltaUsdt6;
        position.usdtBalance6 += feeDeltaUsdt6;
        position.lastRebalanceAt = uint64(block.timestamp);

        receiptHash = _computeReceipt(reasonHash);
        lastReconciliationHash = receiptHash;

        emit CalmRangeDeployed(
            nonce,
            position.tickLower,
            position.tickUpper,
            liquidityUnits,
            feeDeltaUsdt6,
            divergenceBps,
            reasonHash,
            receiptHash
        );
    }

    /// @notice 50% BRAKE: Deterministic exit to 100% USDT when volatility shock or CEX-DEX divergence hits.
    ///         Bypasses cooldown intentionally so the brake can always protect capital immediately.
    function exitToUSDT(
        uint256 usdtProceedsFromWhsk6,
        uint256 lvrSavedDeltaUsdt6,
        uint16 divergenceBps,
        uint16 expectedSlippageBps,
        bytes32 reasonHash
    ) external onlyAuthorized nonReentrant returns (bytes32 receiptHash) {
        if (expectedSlippageBps > policy.maxSlippageBps) {
            revert SlippageExceeded(expectedSlippageBps, policy.maxSlippageBps);
        }
        if (!position.inPool && position.whskBalance18 == 0) revert AlreadyExited();

        return _executeExit(false, usdtProceedsFromWhsk6, lvrSavedDeltaUsdt6, divergenceBps, reasonHash);
    }

    /// @notice 1-click owner emergency unwind to 100% USDT (bypasses cooldown and slippage checks).
    function emergencyExitToUSDT(
        uint256 usdtProceedsFromWhsk6,
        bytes32 reasonHash
    ) external onlyOwner nonReentrant returns (bytes32 receiptHash) {
        if (!position.inPool && position.whskBalance18 == 0) revert AlreadyExited();
        return _executeExit(true, usdtProceedsFromWhsk6, 0, 0, reasonHash);
    }

    function _executeExit(
        bool emergency,
        uint256 usdtProceedsFromWhsk6,
        uint256 lvrSavedDeltaUsdt6,
        uint16 divergenceBps,
        bytes32 reasonHash
    ) internal returns (bytes32 receiptHash) {
        nonce += 1;
        position.regime = Regime.SHOCK;
        position.inPool = false;
        position.tickLower = 0;
        position.tickUpper = 0;
        position.liquidityUnits = 0;
        position.whskBalance18 = 0;
        position.usdtBalance6 += usdtProceedsFromWhsk6;
        position.lvrSavedUsdt6 += lvrSavedDeltaUsdt6;
        position.lastRebalanceAt = uint64(block.timestamp);

        receiptHash = _computeReceipt(reasonHash);
        lastReconciliationHash = receiptHash;

        emit ShockExitExecuted(
            nonce,
            emergency,
            position.usdtBalance6,
            lvrSavedDeltaUsdt6,
            divergenceBps,
            reasonHash,
            receiptHash
        );
    }

    function _computeReceipt(bytes32 reasonHash) internal view returns (bytes32) {
        return keccak256(
            abi.encodePacked(
                nonce,
                uint8(position.regime),
                position.inPool,
                position.tickLower,
                position.tickUpper,
                position.whskBalance18,
                position.usdtBalance6,
                position.feesEarnedUsdt6,
                position.lvrSavedUsdt6,
                reasonHash
            )
        );
    }
}
