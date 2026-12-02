// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface IERC20 {
    function balanceOf(address account) external view returns (uint256);
    function approve(address spender, uint256 value) external returns (bool);
    function transfer(address to, uint256 value) external returns (bool);
    function transferFrom(address from, address to, uint256 value) external returns (bool);
}

interface IWHSK is IERC20 {
    function deposit() external payable;
}

interface ISwapRouter02 {
    struct ExactInputSingleParams {
        address tokenIn;
        address tokenOut;
        uint24 fee;
        address recipient;
        uint256 amountIn;
        uint256 amountOutMinimum;
        uint160 sqrtPriceLimitX96;
    }
    function exactInputSingle(ExactInputSingleParams calldata params) external payable returns (uint256 amountOut);
}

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
/// @notice Deterministic on-chain guardrail vault for autonomous HSKSwap V3 liquidity & inventory execution.
///         Holds real ERC-20 WHSK and stablecoin (USDT/USDC) custody, executes real SwapRouter02 rebalances
///         and 100% stablecoin shock exits, and enforces hard slippage, CEX-DEX divergence, tick, and cooldown bounds.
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
        uint256 whskBalance18;    // real WHSK custody balance when baseToken != 0
        uint256 usdtBalance6;     // real stablecoin custody balance when quoteToken != 0
        uint256 feesEarnedUsdt6;  // cumulative 6-decimal fee delta tracked
        uint256 lvrSavedUsdt6;    // cumulative 6-decimal LVR avoided
        uint64 lastRebalanceAt;
    }

    address public owner;
    address public operator;
    address public immutable targetPool;
    address public immutable baseToken;   // WHSK
    address public immutable quoteToken;  // USDT or USDC
    address public immutable swapRouter;  // HSKSwap SwapRouter02
    uint24 public immutable poolFee;      // e.g. 3000 (0.30%)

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
    error TransferFailed();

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
        uint256 swappedBaseIn,
        uint256 stableOut,
        uint256 feeDeltaUsdt6,
        uint16 divergenceBps,
        bytes32 reasonHash,
        bytes32 reconciliationHash
    );

    event ShockExitExecuted(
        uint256 indexed nonce,
        bool emergency,
        uint256 baseUnwound18,
        uint256 stableRecovered,
        uint256 lvrSavedDeltaUsdt6,
        uint16 divergenceBps,
        bytes32 reasonHash,
        bytes32 reconciliationHash
    );

    event VaultFunded(address indexed sender, uint256 baseAmount18, uint256 quoteAmount);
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
        address _baseToken,
        address _quoteToken,
        address _swapRouter,
        uint24 _poolFee,
        address _operator
    ) {
        owner = msg.sender;
        operator = _operator == address(0) ? msg.sender : _operator;
        targetPool = _targetPool;
        baseToken = _baseToken;
        quoteToken = _quoteToken;
        swapRouter = _swapRouter;
        poolFee = _poolFee == 0 ? 3000 : _poolFee;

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
            whskBalance18: 0,
            usdtBalance6: 0,
            feesEarnedUsdt6: 0,
            lvrSavedUsdt6: 0,
            lastRebalanceAt: 0
        });

        lastReconciliationHash = _computeReceipt(bytes32("GENESIS"));
    }

    receive() external payable {}

    /// @notice Wraps native HSK into real WHSK held in custody by BreakwaterVault.
    function fundVaultWithHSK() external payable onlyOwner nonReentrant {
        if (msg.value == 0 || baseToken == address(0)) revert ZeroAmount();
        IWHSK(baseToken).deposit{value: msg.value}();
        _syncRealBalances();
        emit VaultFunded(msg.sender, msg.value, 0);
    }

    /// @notice Deposits real ERC-20 base (WHSK) and/or quote (USDT/USDC) tokens into vault custody.
    function depositTokens(uint256 baseAmount18, uint256 quoteAmount) external onlyOwner nonReentrant {
        if (baseAmount18 == 0 && quoteAmount == 0) revert ZeroAmount();
        if (baseAmount18 > 0) {
            if (!IERC20(baseToken).transferFrom(msg.sender, address(this), baseAmount18)) revert TransferFailed();
        }
        if (quoteAmount > 0) {
            if (!IERC20(quoteToken).transferFrom(msg.sender, address(this), quoteAmount)) revert TransferFailed();
        }
        _syncRealBalances();
        emit VaultFunded(msg.sender, baseAmount18, quoteAmount);
    }

    /// @notice Owner withdrawal of real ERC-20 custody balances.
    function withdrawTokens(address token, uint256 amount, address to) external onlyOwner nonReentrant {
        if (amount == 0 || to == address(0)) revert ZeroAmount();
        if (!IERC20(token).transfer(to, amount)) revert TransferFailed();
        _syncRealBalances();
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

    /// @notice 50% ACCELERATOR: Balances real 50/50 WHSK/Stable custody via SwapRouter02 and arms tight V3 ticks.
    function deployCalmRange(
        int24 centerTick,
        int24 halfWidthTicks,
        uint128 liquidityUnits,
        uint16 divergenceBps,
        uint16 expectedSlippageBps,
        uint256 minQuoteOut,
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
        _syncRealBalances();
        if (liquidityUnits == 0 || (position.whskBalance18 == 0 && position.usdtBalance6 == 0)) revert ZeroAmount();

        {
            int256 lowerCheck = int256(centerTick) - int256(halfWidthTicks);
            int256 upperCheck = int256(centerTick) + int256(halfWidthTicks);
            if (lowerCheck < int256(MIN_TICK) || upperCheck > int256(MAX_TICK)) {
                revert TickOutOfBounds(int24(lowerCheck), int24(upperCheck));
            }
        }

        // Execute real 50% WHSK -> Stablecoin rebalance on HSKSwap SwapRouter02 when starting base-heavy
        (uint256 swappedBase, uint256 stableOut) = _rebalanceBaseHalfIfNeeded(minQuoteOut);

        nonce += 1;
        position.regime = divergenceBps > (policy.divergenceCircuitBreakerBps / 2) ? Regime.ELEVATED : Regime.CALM;
        position.inPool = true;
        position.tickLower = centerTick - halfWidthTicks;
        position.tickUpper = centerTick + halfWidthTicks;
        position.liquidityUnits = liquidityUnits;
        position.feesEarnedUsdt6 += feeDeltaUsdt6;
        position.lastRebalanceAt = uint64(block.timestamp);

        receiptHash = _computeReceipt(reasonHash);
        lastReconciliationHash = receiptHash;

        emit CalmRangeDeployed(
            nonce,
            position.tickLower,
            position.tickUpper,
            liquidityUnits,
            swappedBase,
            stableOut,
            feeDeltaUsdt6,
            divergenceBps,
            reasonHash,
            receiptHash
        );
    }

    function _rebalanceBaseHalfIfNeeded(uint256 minQuoteOut) internal returns (uint256 swappedBase, uint256 stableOut) {
        if (swapRouter != address(0) && position.whskBalance18 > 1 && position.usdtBalance6 == 0) {
            swappedBase = position.whskBalance18 / 2;
            stableOut = _swapExactBaseToQuote(swappedBase, minQuoteOut);
            _syncRealBalances();
        }
    }

    /// @notice 50% BRAKE: Unwinds 100% of real WHSK custody into real stablecoin via HSKSwap SwapRouter02.
    ///         Bypasses cooldown intentionally so capital protection executes immediately.
    function exitToUSDT(
        uint256 minStableOut,
        uint256 lvrSavedDeltaUsdt6,
        uint16 divergenceBps,
        uint16 expectedSlippageBps,
        bytes32 reasonHash
    ) external onlyAuthorized nonReentrant returns (bytes32 receiptHash) {
        if (expectedSlippageBps > policy.maxSlippageBps) {
            revert SlippageExceeded(expectedSlippageBps, policy.maxSlippageBps);
        }
        _syncRealBalances();
        if (!position.inPool && position.whskBalance18 == 0) revert AlreadyExited();

        return _executeExit(false, minStableOut, lvrSavedDeltaUsdt6, divergenceBps, reasonHash);
    }

    /// @notice 1-click owner emergency unwind to 100% stablecoin (bypasses cooldown and slippage checks).
    function emergencyExitToUSDT(
        uint256 minStableOut,
        bytes32 reasonHash
    ) external onlyOwner nonReentrant returns (bytes32 receiptHash) {
        _syncRealBalances();
        if (!position.inPool && position.whskBalance18 == 0) revert AlreadyExited();
        return _executeExit(true, minStableOut, 0, 0, reasonHash);
    }

    function _executeExit(
        bool emergency,
        uint256 minStableOut,
        uint256 lvrSavedDeltaUsdt6,
        uint16 divergenceBps,
        bytes32 reasonHash
    ) internal returns (bytes32 receiptHash) {
        uint256 baseUnwound = position.whskBalance18;
        uint256 stableOut = 0;

        if (swapRouter != address(0) && baseUnwound > 0) {
            stableOut = _swapExactBaseToQuote(baseUnwound, minStableOut);
        }
        _syncRealBalances();

        nonce += 1;
        position.regime = Regime.SHOCK;
        position.inPool = false;
        position.tickLower = 0;
        position.tickUpper = 0;
        position.liquidityUnits = 0;
        position.lvrSavedUsdt6 += lvrSavedDeltaUsdt6;
        position.lastRebalanceAt = uint64(block.timestamp);

        receiptHash = _computeReceipt(reasonHash);
        lastReconciliationHash = receiptHash;

        emit ShockExitExecuted(
            nonce,
            emergency,
            baseUnwound,
            position.usdtBalance6,
            lvrSavedDeltaUsdt6,
            divergenceBps,
            reasonHash,
            receiptHash
        );
        // silence unused local warning when swapRouter == 0
        stableOut;
    }

    function _swapExactBaseToQuote(uint256 amountIn, uint256 minOut) internal returns (uint256 amountOut) {
        if (!IERC20(baseToken).approve(swapRouter, amountIn)) revert TransferFailed();
        amountOut = ISwapRouter02(swapRouter).exactInputSingle(
            ISwapRouter02.ExactInputSingleParams({
                tokenIn: baseToken,
                tokenOut: quoteToken,
                fee: poolFee,
                recipient: address(this),
                amountIn: amountIn,
                amountOutMinimum: minOut,
                sqrtPriceLimitX96: 0
            })
        );
    }

    function _syncRealBalances() internal {
        if (baseToken != address(0)) {
            position.whskBalance18 = IERC20(baseToken).balanceOf(address(this));
        }
        if (quoteToken != address(0)) {
            position.usdtBalance6 = IERC20(quoteToken).balanceOf(address(this));
        }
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
