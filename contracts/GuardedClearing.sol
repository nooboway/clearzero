// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;
import {FHE, euint64, ebool, externalEuint64, externalEuint32} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaMultiChainConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

interface IGuardedAsset {
    function confidentialTransferFrom(address,address,euint64) external returns(euint64);
    function confidentialTransfer(address,euint64) external returns(euint64);
}

// Local replay mitigation candidate. No testnet deployment.
contract GuardedClearing is ZamaMultiChainConfig {
    IGuardedAsset public immutable asset;
    mapping(address=>euint64) public free;
    mapping(address=>euint64) public moved;
    enum Stage { None, Open, Frozen, Pending, Short, Settled, Cancelled }
    struct Round {
        address owner;
        Stage stage;
        uint64 deadline;
        uint16 edges;
        uint16 approved;
        uint16 processed;
        uint16 netted;
        uint32 version;
        ebool feasible;
    }
    struct Position {
        bool member;
        bool ready;
        euint64 incoming;
        euint64 outgoing;
        euint64 pay;
        euint64 receiveAmount;
        euint64 held;
    }
    struct Edge {address debtor; address creditor; euint64 amount; bool approved;}
    mapping(bytes32=>Round) public rounds;
    mapping(bytes32=>address[]) public members;
    mapping(bytes32=>mapping(address=>Position)) public positions;
    mapping(bytes32=>mapping(uint256=>Edge)) public obligations;
    event Status(bytes32 indexed id, Stage stage, uint32 version);
    constructor(IGuardedAsset token){require(address(token).code.length!=0);asset=token;}
    function save(euint64 x,address who) internal returns(euint64){
        FHE.allowThis(x); FHE.allow(x,who); return x;
    }
    function deposit(externalEuint64 h,bytes calldata proof) external {
        euint64 x=FHE.fromExternal(h,proof);
        FHE.allowTransient(x,address(asset));
        euint64 actual=asset.confidentialTransferFrom(msg.sender,address(this),x);
        moved[msg.sender]=save(actual,msg.sender);
        free[msg.sender]=save(FHE.add(free[msg.sender],actual),msg.sender);
    }
    function withdraw(externalEuint64 h,bytes calldata proof) external {
        euint64 x=FHE.fromExternal(h,proof);
        euint64 allowed=FHE.select(FHE.ge(free[msg.sender],x),x,FHE.asEuint64(0));
        FHE.allowTransient(allowed,address(asset));
        euint64 actual=asset.confidentialTransfer(msg.sender,allowed);
        moved[msg.sender]=save(actual,msg.sender);
        free[msg.sender]=save(FHE.sub(free[msg.sender],actual),msg.sender);
    }
    function stage(bytes32 id,Stage s) internal {
        rounds[id].stage=s; emit Status(id,s,rounds[id].version);
    }
    function open(bytes32 id,address[] calldata list) external {
        Round storage r=rounds[id];
        require(r.stage==Stage.None && list.length>=2 && list.length<=5);
        for(uint i;i<list.length;i++){
            address a=list[i]; require(a!=address(0)&&!positions[id][a].member);
            positions[id][a].member=true;
        }
        require(positions[id][msg.sender].member);
        members[id]=list; r.owner=msg.sender;r.deadline=uint64(block.timestamp+1 days);
        stage(id,Stage.Open);
    }
    mapping(address => mapping(bytes32 => bool)) private usedInput;
    mapping(bytes32 => bytes32) private invoiceRound;
    mapping(bytes32 => mapping(uint => bytes32)) public invoiceCommitment;
    error DuplicateInput();
    error DuplicateInvoice();

    // Both parties must agree on the same salted commitment outside the contract.
    function propose(bytes32 id,address to,bytes32 invoice,externalEuint32 h,bytes calldata proof) external {
        Round storage r=rounds[id];
        require(r.stage==Stage.Open && r.edges<20 && msg.sender!=to);
        require(positions[id][msg.sender].member && positions[id][to].member);
        require(id != bytes32(0) && invoice != bytes32(0));
        bytes32 handle = externalEuint32.unwrap(h);
        if (usedInput[msg.sender][handle]) revert DuplicateInput();
        bytes32 key = keccak256(abi.encode(msg.sender, to, invoice));
        bytes32 prior = invoiceRound[key];
        if (prior != bytes32(0) && rounds[prior].stage != Stage.Cancelled) revert DuplicateInvoice();
        usedInput[msg.sender][handle] = true;
        invoiceRound[key] = id;
        invoiceCommitment[id][r.edges] = invoice;
        euint64 x=FHE.asEuint64(FHE.fromExternal(h,proof));
        FHE.allow(x,to);
        obligations[id][r.edges++]=Edge(msg.sender,to,save(x,msg.sender),false);
    }
    function approve(bytes32 id,uint index) external {
        Edge storage e=obligations[id][index]; Round storage r=rounds[id];
        require(r.stage==Stage.Open && e.creditor==msg.sender && !e.approved);
        e.approved=true; r.approved++;
    }
    function freeze(bytes32 id) external {
        Round storage r=rounds[id];
        require(r.owner==msg.sender && r.stage==Stage.Open && r.edges>0 && r.edges==r.approved);
        stage(id,Stage.Frozen);
    }
    function aggregate(bytes32 id,uint count) external {
        Round storage r=rounds[id];
        require(r.stage==Stage.Frozen && count>0 && r.processed+count<=r.edges);
        for(uint i;i<count;i++){
            Edge storage e=obligations[id][r.processed++];
            Position storage d=positions[id][e.debtor]; Position storage c=positions[id][e.creditor];
            d.outgoing=FHE.allowThis(FHE.add(d.outgoing,e.amount));
            c.incoming=FHE.allowThis(FHE.add(c.incoming,e.amount));
        }
    }
    function net(bytes32 id,address a) external {
        Round storage r=rounds[id]; Position storage p=positions[id][a];
        require(r.stage==Stage.Frozen && r.processed==r.edges && p.member && !p.ready);
        p.ready=true;r.netted++;
        if(!FHE.isInitialized(p.incoming))p.incoming=FHE.asEuint64(0);
        if(!FHE.isInitialized(p.outgoing))p.outgoing=FHE.asEuint64(0);
        save(p.incoming,a);save(p.outgoing,a);
        euint64 matched=FHE.min(p.incoming,p.outgoing);
        p.pay=save(FHE.sub(p.outgoing,matched),a);
        p.receiveAmount=save(FHE.sub(p.incoming,matched),a);
    }
    function reserve(bytes32 id,externalEuint64 h,bytes calldata proof) external {
        Round storage r=rounds[id]; Position storage p=positions[id][msg.sender];
        require((r.stage==Stage.Frozen||r.stage==Stage.Short)&&p.ready && block.timestamp<r.deadline);
        euint64 amount=FHE.min(free[msg.sender],FHE.fromExternal(h,proof));
        free[msg.sender]=save(FHE.sub(free[msg.sender],amount),msg.sender);
        p.held=save(FHE.add(p.held,amount),msg.sender);r.version++;
    }
    function check(bytes32 id) external {
        Round storage r=rounds[id]; address[] storage list=members[id];
        require(msg.sender==r.owner && (r.stage==Stage.Frozen||r.stage==Stage.Short) && r.netted==list.length && block.timestamp<r.deadline);
        ebool ok=FHE.asEbool(true);
        for(uint i;i<list.length;i++){
            Position storage p=positions[id][list[i]];
            ok=FHE.and(ok,FHE.ge(p.held,p.pay));
        }
        r.feasible=FHE.allowThis(ok); FHE.makePubliclyDecryptable(ok);stage(id,Stage.Pending);
    }
    function finish(bytes32 id,bool ok,bytes calldata proof) external {
        Round storage r=rounds[id];
        require(r.stage==Stage.Pending && block.timestamp<r.deadline);
        bytes32[] memory handles=new bytes32[](1);handles[0]=ebool.unwrap(r.feasible);
        FHE.checkSignatures(handles,abi.encode(ok),proof);
        if(!ok){stage(id,Stage.Short);return;}
        release(id,true);stage(id,Stage.Settled);
    }
    function cancel(bytes32 id) external {
        Round storage r=rounds[id];
        require(r.stage>=Stage.Open && r.stage<=Stage.Short && block.timestamp>=r.deadline);
        release(id,false);stage(id,Stage.Cancelled);
    }
    function release(bytes32 id,bool settle) internal {
        address[] storage list=members[id];
        for(uint i;i<list.length;i++){
            address a=list[i];Position storage p=positions[id][a];
            euint64 x=p.held;
            if(settle)x=FHE.add(FHE.sub(x,p.pay),p.receiveAmount);
            free[a]=save(FHE.add(free[a],x),a);
            p.held=euint64.wrap(bytes32(0));
        }
    }
    function discharged(bytes32 id,uint i) external view returns(bool){
        return rounds[id].stage==Stage.Settled && obligations[id][i].approved;
    }
}


