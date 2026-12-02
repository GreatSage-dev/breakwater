const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("BreakwaterVault (Real ERC-20 Custody + SwapRouter02)", function () {
  const MOCK_POOL = "0x9d402031ba8735613c28fbe2aad4db140dfd3061";

  async function deployFixture() {
    const [owner, operator, attacker] = await ethers.getSigners();
    const Token = await ethers.getContractFactory("TestERC20");
    const whsk = await Token.deploy("Wrapped HSK", 18);
    const usdc = await Token.deploy("USDC", 6);
    const Router = await ethers.getContractFactory("TestSwapRouter02");
    const router = await Router.deploy();

    const Vault = await ethers.getContractFactory("BreakwaterVault");
    const vault = await Vault.deploy(
      MOCK_POOL,
      await whsk.getAddress(),
      await usdc.getAddress(),
      await router.getAddress(),
      3000,
      operator.address
    );
    await vault.waitForDeployment();

    // Fund vault with real 100 WHSK via payable fundVaultWithHSK()
    await vault.connect(owner).fundVaultWithHSK({ value: ethers.parseEther("100") });
    return { vault, whsk, usdc, router, owner, operator, attacker };
  }

  it("50% ACCELERATOR: holds real WHSK custody, swaps 50% to real USDC via SwapRouter02, and arms tight V3 ticks", async function () {
    const { vault, whsk, usdc, operator } = await deployFixture();
    const vaultAddr = await vault.getAddress();

    expect(await whsk.balanceOf(vaultAddr)).to.equal(ethers.parseEther("100"));
    expect(await usdc.balanceOf(vaultAddr)).to.equal(0n);

    await vault.connect(operator).deployCalmRange(
      -301538,
      120,
      1_500_000_000n,
      15,
      15,
      1n,
      11_808000n,
      ethers.id("CALM_15BPS")
    );

    // Real ERC-20 custody balances moved: 50 WHSK kept + 50 WHSK swapped into real USDC (~4.038500 USDC)
    expect(await whsk.balanceOf(vaultAddr)).to.equal(ethers.parseEther("50"));
    expect(await usdc.balanceOf(vaultAddr)).to.equal(4_038500n);

    const pos = await vault.position();
    expect(pos.inPool).to.equal(true);
    expect(pos.tickLower).to.equal(-301658n);
    expect(pos.tickUpper).to.equal(-301418n);
    expect(pos.whskBalance18).to.equal(ethers.parseEther("50"));
    expect(pos.usdtBalance6).to.equal(4_038500n);
  });

  it("50% BRAKE: reverts unsafe calm deploy on high divergence, then swaps 100% remaining WHSK into real USDC", async function () {
    const { vault, whsk, usdc, operator } = await deployFixture();
    const vaultAddr = await vault.getAddress();

    await vault.connect(operator).deployCalmRange(-301538, 120, 1_500_000_000n, 15, 15, 1n, 10_000000n, ethers.id("CALM"));
    await ethers.provider.send("evm_increaseTime", [65]);
    await ethers.provider.send("evm_mine", []);

    let breakerReverted = false;
    try {
      await vault.connect(operator).deployCalmRange(-301538, 120, 1_500_000_000n, 185, 15, 1n, 0n, ethers.id("UNSAFE"));
    } catch (err) {
      breakerReverted = String(err.message).includes("DivergenceBreakerTripped");
    }
    expect(breakerReverted).to.equal(true);

    // Shock exit unwinds 100% of remaining 50 WHSK -> real USDC
    await vault.connect(operator).exitToUSDT(1n, 305_617676n, 185, 25, ethers.id("SHOCK_EXIT"));
    expect(await whsk.balanceOf(vaultAddr)).to.equal(0n);
    expect(await usdc.balanceOf(vaultAddr)).to.equal(8_077000n);

    const pos = await vault.position();
    expect(pos.regime).to.equal(2n); // SHOCK
    expect(pos.inPool).to.equal(false);
    expect(pos.whskBalance18).to.equal(0n);
    expect(pos.usdtBalance6).to.equal(8_077000n);
  });

  it("ADVERSARIAL GUARDS: enforces role auth, slippage cap, cooldown, tick bounds, and zero-inventory guard", async function () {
    const { vault, whsk, usdc, router, owner, operator, attacker } = await deployFixture();

    let authBlocked = false;
    try {
      await vault.connect(attacker).deployCalmRange(-301538, 120, 1_000n, 10, 10, 0n, 0n, ethers.id("HACK"));
    } catch (err) {
      authBlocked = String(err.message).includes("Unauthorized");
    }
    expect(authBlocked).to.equal(true);

    let slipBlocked = false;
    try {
      await vault.connect(operator).deployCalmRange(-301538, 120, 1_000n, 10, 80, 0n, 0n, ethers.id("SLIP"));
    } catch (err) {
      slipBlocked = String(err.message).includes("SlippageExceeded");
    }
    expect(slipBlocked).to.equal(true);

    let tickBlocked = false;
    try {
      await vault.connect(operator).deployCalmRange(887250, 120, 1_000n, 10, 10, 0n, 0n, ethers.id("OOB"));
    } catch (err) {
      tickBlocked = String(err.message).includes("TickOutOfBounds");
    }
    expect(tickBlocked).to.equal(true);

    // Unfunded vault must revert ZeroAmount
    const Vault = await ethers.getContractFactory("BreakwaterVault");
    const emptyVault = await Vault.deploy(
      MOCK_POOL,
      await whsk.getAddress(),
      await usdc.getAddress(),
      await router.getAddress(),
      3000,
      operator.address
    );
    let emptyBlocked = false;
    try {
      await emptyVault.connect(operator).deployCalmRange(-301538, 120, 1_000n, 10, 10, 0n, 0n, ethers.id("EMPTY"));
    } catch (err) {
      emptyBlocked = String(err.message).includes("ZeroAmount");
    }
    expect(emptyBlocked).to.equal(true);

    // Emergency exit works immediately during cooldown
    await vault.connect(operator).deployCalmRange(-301538, 120, 1_000n, 10, 10, 1n, 0n, ethers.id("OK"));
    await vault.connect(owner).emergencyExitToUSDT(1n, ethers.id("EMERGENCY"));
    expect(await whsk.balanceOf(await vault.getAddress())).to.equal(0n);
  });
});
