const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("BreakwaterVault", function () {
  const MOCK_POOL = "0x4ff515761864e7838b0adb8b5b2b8b7a068905dc";
  const INITIAL_WHSK = ethers.parseUnits("50000", 18);
  const INITIAL_USDT = ethers.parseUnits("4000", 6);

  async function deployFixture() {
    const [owner, operator, attacker] = await ethers.getSigners();
    const Vault = await ethers.getContractFactory("BreakwaterVault");
    const vault = await Vault.deploy(MOCK_POOL, operator.address, INITIAL_WHSK, INITIAL_USDT);
    await vault.waitForDeployment();
    return { vault, owner, operator, attacker };
  }

  it("50% ACCELERATOR: deploys tight CALM V3 range, accrues 6-decimal fees, and emits deterministic receipt", async function () {
    const { vault, operator } = await deployFixture();
    const reasonHash = ethers.id("CALM_REGIME_SPREAD_18_BPS");
    const feeDelta = 14_500000n; // 14.500000 USDT

    const tx = await vault.connect(operator).deployCalmRange(
      -301538,
      120,
      1_500_000_000n,
      18,
      15,
      feeDelta,
      reasonHash
    );
    await tx.wait();

    const pos = await vault.position();
    expect(pos.regime).to.equal(0n); // CALM
    expect(pos.inPool).to.equal(true);
    expect(pos.tickLower).to.equal(-301658n);
    expect(pos.tickUpper).to.equal(-301418n);
    expect(pos.feesEarnedUsdt6).to.equal(feeDelta);
    expect(pos.usdtBalance6).to.equal(INITIAL_USDT + feeDelta);
    expect(await vault.nonce()).to.equal(1n);
    expect(await vault.lastReconciliationHash()).to.not.equal(ethers.ZeroHash);
  });

  it("50% BRAKE: blocks tight LP when CEX-DEX divergence trips circuit breaker, then exits to 100% USDT immediately", async function () {
    const { vault, operator } = await deployFixture();

    // First enter pool in CALM regime
    await vault.connect(operator).deployCalmRange(-301538, 120, 1_500_000_000n, 18, 15, 10_000000n, ethers.id("CALM"));

    // Divergence = 140 bps > breaker (75 bps) -> MUST REVERT
    await ethers.provider.send("evm_increaseTime", [65]);
    await ethers.provider.send("evm_mine", []);

    let reverted = false;
    try {
      await vault.connect(operator).deployCalmRange(-301538, 120, 1_500_000_000n, 140, 15, 0n, ethers.id("UNSAFE"));
    } catch (err) {
      reverted = String(err.message).includes("DivergenceBreakerTripped");
    }
    expect(reverted).to.equal(true);

    // Immediate shock exit to 100% USDT (even without waiting for cooldown)
    const proceeds = 4018_000000n;
    const lvrSaved = 186_420000n; // $186.420000 LVR saved
    await vault.connect(operator).exitToUSDT(proceeds, lvrSaved, 140, 30, ethers.id("SHOCK_KR_EXCHANGE_HALT"));

    const pos = await vault.position();
    expect(pos.regime).to.equal(2n); // SHOCK
    expect(pos.inPool).to.equal(false);
    expect(pos.whskBalance18).to.equal(0n);
    expect(pos.usdtBalance6).to.equal(INITIAL_USDT + 10_000000n + proceeds);
    expect(pos.lvrSavedUsdt6).to.equal(lvrSaved);
  });

  it("ADVERSARIAL GUARDS: enforces cooldown, slippage cap, range bounds, and role authorization", async function () {
    const { vault, owner, operator, attacker } = await deployFixture();

    // Attacker cannot deploy or update policy
    let authBlocked = false;
    try {
      await vault.connect(attacker).deployCalmRange(-301538, 120, 1_000n, 10, 10, 0n, ethers.id("HACK"));
    } catch (err) {
      authBlocked = String(err.message).includes("Unauthorized");
    }
    expect(authBlocked).to.equal(true);

    // Slippage > maxSlippageBps (50) reverts
    let slippageBlocked = false;
    try {
      await vault.connect(operator).deployCalmRange(-301538, 120, 1_000n, 10, 80, 0n, ethers.id("SLIP"));
    } catch (err) {
      slippageBlocked = String(err.message).includes("SlippageExceeded");
    }
    expect(slippageBlocked).to.equal(true);

    // Valid deploy followed immediately by second deploy reverts with CooldownActive
    await vault.connect(operator).deployCalmRange(-301538, 120, 1_000n, 10, 10, 0n, ethers.id("OK"));
    let cooldownBlocked = false;
    try {
      await vault.connect(operator).deployCalmRange(-301538, 120, 1_000n, 10, 10, 0n, ethers.id("CHURN"));
    } catch (err) {
      cooldownBlocked = String(err.message).includes("CooldownActive");
    }
    expect(cooldownBlocked).to.equal(true);

    // Owner 1-click emergency exit works immediately during cooldown
    await vault.connect(owner).emergencyExitToUSDT(3900_000000n, ethers.id("OWNER_EMERGENCY"));
    const pos = await vault.position();
    expect(pos.inPool).to.equal(false);
    expect(pos.whskBalance18).to.equal(0n);
  });

  it("POLICY VALIDATION: updates policy cleanly within bounds and rejects unsafe policy values", async function () {
    const { vault, operator } = await deployFixture();

    await vault.connect(operator).updatePolicy(35, 60, 120, 80, 900);
    const p = await vault.policy();
    expect(p.maxSlippageBps).to.equal(35n);
    expect(p.divergenceCircuitBreakerBps).to.equal(60n);
    expect(p.cooldownSeconds).to.equal(120n);

    let invalidBlocked = false;
    try {
      await vault.connect(operator).updatePolicy(900, 60, 120, 80, 900); // > 500 bps cap
    } catch (err) {
      invalidBlocked = String(err.message).includes("InvalidPolicy");
    }
    expect(invalidBlocked).to.equal(true);
  });

  it("AUDIT REGRESSION (B1): blocks out-of-bounds Uniswap V3 ticks and zero-inventory deploys", async function () {
    const [owner, operator] = await ethers.getSigners();
    const Vault = await ethers.getContractFactory("BreakwaterVault");

    // Zero-inventory vault must refuse deployCalmRange
    const emptyVault = await Vault.deploy(MOCK_POOL, operator.address, 0n, 0n);
    await emptyVault.waitForDeployment();
    let emptyBlocked = false;
    try {
      await emptyVault.connect(operator).deployCalmRange(-301538, 120, 1_000n, 10, 10, 0n, ethers.id("EMPTY"));
    } catch (err) {
      emptyBlocked = String(err.message).includes("ZeroAmount");
    }
    expect(emptyBlocked).to.equal(true);

    // Tick exceeding Uniswap V3 MIN_TICK/MAX_TICK (-887272..887272) must revert TickOutOfBounds
    const fundedVault = await Vault.deploy(MOCK_POOL, operator.address, INITIAL_WHSK, INITIAL_USDT);
    await fundedVault.waitForDeployment();
    let tickBlocked = false;
    try {
      await fundedVault.connect(operator).deployCalmRange(887250, 120, 1_000n, 10, 10, 0n, ethers.id("TICK_OOB"));
    } catch (err) {
      tickBlocked = String(err.message).includes("TickOutOfBounds");
    }
    expect(tickBlocked).to.equal(true);
  });
});
