# ERC-7984 compatibility decision · 20 December 2026

**BLOCKED for a supported Tidepool wrapper on chain 97.** Preserve the historical experimental deployment and separate asset selection. Use the official cUSDCMock guarded pair for the supported Zama demonstration. No peer overrides, package edits, token migration or contract deployment.

[OpenZeppelin releases](https://github.com/OpenZeppelin/openzeppelin-confidential-contracts/releases) and [npm metadata](https://registry.npmjs.org/@openzeppelin%2fconfidential-contracts/latest) identify the published package line. The registry response captured in [oz.json](evidence/engineering-optimization/oz.json) declares exactly @fhevm/solidity 0.11.1 for 0.5.3. Both latest and dev point to that release. [Zama tags](evidence/engineering-optimization/fhe.json) distinguish latest 0.13.4, next 0.14.9 and prerelease 0.14.9-2. The [OpenZeppelin token API](https://docs.openzeppelin.com/confidential-contracts/api/token) documents ERC-7984 wrapping. A shared interface does not guarantee host or accounting compatibility.

| Option | Support and reproducibility | Host, asset and lifecycle | Migration and upkeep |
|---|---|---|---|
| OZ 0.5.3 with declared 0.11.1 | Exact peer pair, lockable | ERC-7984 wrapper available. Shipped ZamaConfig lacks 97. No supported full chain lifecycle established | Downgrading loses host configuration. Reject for this release |
| OZ 0.5.3 with latest FHE 0.13.4 | Outside peer range | Same wrapper interface, still missing chain 97 in package configuration | No benefit from migrating. Reject |
| Historical 0.5.3 with 0.14.9 | Reconstructable with historical workaround only | Chain 97 config present. Existing Tidepool evidence covers wrapping, deposit and redemption, without upstream pairing support | Retain as experimental. Requires separate future migration and collateral review |
| Newer OZ or alternative maintained wrapper | No newer tagged OZ build or separately supported replacement verified in reviewed sources | ERC-7984 alone cannot establish exact Tidepool underlying, exchange rate, pending redemption and callback accounting | Require maintained lockable versions, source verification and a new approved pair before switching |
| Official cUSDCMock with current host | Pinned core installation succeeds without experimental package | Supported demo path for encryption, wrapping and clearing on 97. Different collateral from Tidepool | Keep existing deployment. No asset substitution |

## Reproduce

Run npm view @openzeppelin/confidential-contracts dist-tags version peerDependencies --json and npm view @fhevm/solidity dist-tags --json. In separate fresh directories run npm pack @fhevm/solidity@VERSION for each [recorded version and SHA-256](evidence/engineering-optimization/hosts.txt), extract the tarball and inspect package/config/ZamaConfig.sol for the chain ID dispatch. See also [Zama releases](https://github.com/zama-ai/fhevm/releases). Registry tags may move. Absence of bundled configuration does not rule out a custom implementation. That would require a separate review and approval.

No supported new pair passed this prerequisite, so no replacement lifecycle was validated. Before migration require positive underlying balance deltas, wrapped supply and vault credits, authorized withdrawal, request and finalization of unwrap, exact recipient credit and collateral conservation including pending liabilities. Compile success and older receipts do not satisfy that gate.
