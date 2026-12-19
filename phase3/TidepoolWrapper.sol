// SPDX-License-Identifier: MIT
pragma solidity 0.8.27;
import {ERC7984ERC20Wrapper} from "@openzeppelin/confidential-contracts/token/ERC7984/extensions/ERC7984ERC20Wrapper.sol";
import {ERC7984} from "@openzeppelin/confidential-contracts/token/ERC7984/ERC7984.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {ZamaMultiChainConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {euint64} from "@fhevm/solidity/lib/FHE.sol";

contract TidepoolWrapper is ERC7984ERC20Wrapper, ZamaMultiChainConfig {
    address constant TOKEN = 0x38d81431B9f76d9699AF7517040D5221D9dEA252;

    constructor() ERC7984("ClearZero Confidential Tidepool Test USDC","ctUSDC","")
        ERC7984ERC20Wrapper(IERC20(TOKEN)) {
        require(block.chainid == 97 && decimals() == 6 && rate() == 1);
        require(TOKEN.codehash == 0xd2722868c4732ee49432038c5633af8c51c7aaa76ea89db64b95e79a3ff7f9bc);
    }

    function wrap(address to,uint256 amount) public override returns(euint64 minted) {
        uint256 prior = IERC20(TOKEN).balanceOf(address(this));
        minted = super.wrap(to,amount);
        require(IERC20(TOKEN).balanceOf(address(this)) == prior + amount);
    }
}
