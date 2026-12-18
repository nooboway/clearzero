// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;
import {FHE,euint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaMultiChainConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
contract SumBench is ZamaMultiChainConfig {
    euint64 public total;
    function measure(bool tree) external {
        require(block.chainid==31337);
        euint64[8] memory x;
        for(uint i;i<8;i++) x[i]=FHE.asEuint64(uint64(i+1));
        if(tree){
            for(uint width=1;width<8;width*=2)
                for(uint i;i<8;i+=2*width)x[i]=FHE.add(x[i],x[i+width]);
        }else{
            for(uint i=1;i<8;i++)x[0]=FHE.add(x[0],x[i]);
        }
        total=FHE.allowThis(x[0]);
        FHE.allow(total,msg.sender);
    }
}
