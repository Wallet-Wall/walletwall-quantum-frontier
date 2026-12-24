# WalletWall Quantum Frontier

Interactive research exhibits exploring cryptographic security, blockchain exposure, and the post-quantum frontier.

## Foundational research and interactive exhibits

WalletWall keeps its research and its exhibits in two repositories, and each is the authoritative home of one kind of work.

- **Foundational research and experimental evidence** live in [walletwall-quantum-lab](https://github.com/Wallet-Wall/walletwall-quantum-lab). Quantum Lab holds the research itself: sealed evidence packages, results, methods and the decisions behind them. It is where a finding is made, reviewed and preserved.
- **Interactive exhibits** live here. An exhibit presents research that already exists, and adds interaction and design; it adds no findings of its own. Each exhibit that presents Quantum Lab research names one Quantum Lab commit, fetches exactly that commit to build, and traces every figure it shows to a file at that commit. This repository reuses Quantum Lab's evidence conventions and design language and does not change it.

Each exhibit lives in its own top-level folder and can be distributed on its own. Each is one self-contained HTML page, built reproducibly from its own sources. Every scientific claim in it is traced to a pinned primary source. The pages fetch nothing while they run and store nothing.

| Exhibit | What it shows |
|---|---|
| [`exposure/`](exposure/) | **The Living Exposure** ("WalletWall \| Exposure"): what Ethereum, Bitcoin and Solana transactions reveal about cryptographic keys, stage by stage, and what that would mean under a hypothetical quantum computer. |
| [`quantum-lab/`](quantum-lab/) | **The Living Exhibit** ("WalletWall \| Quantum Lab"): Quantum Lab's published research as three rooms and a ledger, with every figure traced to the pinned research it comes from. Moved here from the `explore/` directory of walletwall-quantum-lab. |
| [`recovery/`](recovery/) | **The Living Recovery** ("WalletWall \| Recovery"): when something goes wrong with a vault, who can still act. One wall with a doorway for each act, open, shut or not measured, as Quantum Lab's studies of two experimental prototypes recorded it. |

Licence: MIT (see `LICENSE`). Third-party material and its licences are listed in `THIRD-PARTY-NOTICES.md`.
