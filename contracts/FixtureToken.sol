// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;
import {FHE,euint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaMultiChainConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
// Local fixture only. No operator permissions.
contract FixtureToken is ZamaMultiChainConfig {
 mapping(address=>euint64) public balances;
 constructor(){require(block.chainid==31337);balances[msg.sender]=FHE.allowThis(FHE.asEuint64(100));}
 function confidentialTransferFrom(address a,address b,euint64 x) external returns(euint64){return move(a,b,x);}
 function confidentialTransfer(address b,euint64 x) external returns(euint64){return move(msg.sender,b,x);}
 function move(address a,address b,euint64 x) internal returns(euint64){
   euint64 actual=FHE.select(FHE.ge(balances[a],x),x,FHE.asEuint64(0));
   balances[a]=FHE.allowThis(FHE.sub(balances[a],actual));
   balances[b]=FHE.allowThis(FHE.add(balances[b],actual));
   FHE.allowTransient(actual,msg.sender);return actual;
 }
}
