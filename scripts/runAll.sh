#!/usr/bin/env bash
set -e

echo "→ Deploying contracts to Sepolia testnet…"
npx hardhat run scripts/deploy.js --network sepolia

echo "→ Funding Paymaster…"
npx hardhat run scripts/fundPaymaster.js --network sepolia

echo "All done!"
