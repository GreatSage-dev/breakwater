// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @notice Minimal deterministic ERC-20 + SwapRouter02 test harness for Hardhat custody tests (never deployed to live networks).
contract TestERC20 {
    string public name;
    uint8 public decimals;
    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;

    constructor(string memory _name, uint8 _decimals) {
        name = _name;
        decimals = _decimals;
    }

    function mint(address to, uint256 amt) external {
        balanceOf[to] += amt;
    }

    function deposit() external payable {
        balanceOf[msg.sender] += msg.value;
    }

    function approve(address spender, uint256 amt) external returns (bool) {
        allowance[msg.sender][spender] = amt;
        return true;
    }

    function transfer(address to, uint256 amt) external returns (bool) {
        require(balanceOf[msg.sender] >= amt, "bal");
        balanceOf[msg.sender] -= amt;
        balanceOf[to] += amt;
        return true;
    }

    function transferFrom(address from, address to, uint256 amt) external returns (bool) {
        require(balanceOf[from] >= amt && allowance[from][msg.sender] >= amt, "allow");
        allowance[from][msg.sender] -= amt;
        balanceOf[from] -= amt;
        balanceOf[to] += amt;
        return true;
    }
}

contract TestSwapRouter02 {
    struct ExactInputSingleParams {
        address tokenIn;
        address tokenOut;
        uint24 fee;
        address recipient;
        uint256 amountIn;
        uint256 amountOutMinimum;
        uint160 sqrtPriceLimitX96;
    }

    // Converts WHSK (18 dec) -> USDC/USDT (6 dec) at $0.08077 (80770 micro-USD per WHSK)
    function exactInputSingle(ExactInputSingleParams calldata p) external payable returns (uint256 amountOut) {
        require(TestERC20(p.tokenIn).transferFrom(msg.sender, address(this), p.amountIn), "in");
        amountOut = (p.amountIn * 80770) / 1e18;
        require(amountOut >= p.amountOutMinimum, "slip");
        TestERC20(p.tokenOut).mint(p.recipient, amountOut);
    }
}
