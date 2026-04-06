// scripts/deploy.js
require("dotenv").config();
const hre = require("hardhat");
const { ethers } = require("ethers"); // Direct ethers import

async function main() {
  // 1) Validate environment
  if (!process.env.SEPOLIA_RPC_URL) {
    throw new Error("❌ SEPOLIA_RPC_URL not set in .env");
  }
  if (!process.env.PRIVATE_KEY) {
    throw new Error("❌ PRIVATE_KEY not set in .env");
  }

  // 2) Create provider and wallet (bypass hardhat-ethers signer issue)
  console.log("⏳ Initializing provider and wallet...");
  const provider = new ethers.providers.JsonRpcProvider(process.env.SEPOLIA_RPC_URL);
  const deployer = new ethers.Wallet(process.env.PRIVATE_KEY, provider);
  console.log("🚀 Deploying from:", deployer.address);
  console.log("🌐 Network:", hre.network.name);

  // 3) Check balance and network connectivity
  const bal = await provider.getBalance(deployer.address);
  console.log("💰 Balance:   ", ethers.utils.formatEther(bal), "ETH");
  if (bal.lt(ethers.utils.parseEther("0.01"))) {
    throw new Error("❌ Not enough ETH to pay gas (need ≥ 0.01)");
  }
  console.log("⏳ Checking network connectivity...");
  try {
    const blockNumber = await provider.getBlockNumber();
    console.log("✅ Connected to network, latest block:", blockNumber);
  } catch (error) {
    throw new Error(`❌ Failed to connect to network: ${error.message}`);
  }

  // 4) Configure gas settings
  const gasSettings = {
    gasLimit: 3000000,
  };
  console.log("⛽ Gas settings:", gasSettings);

  // 5) Deploy MinimalForwarder
  console.log("⏳ Deploying MinimalForwarder...");
  const ForwarderFactory = await hre.ethers.getContractFactory("MinimalForwarder", deployer);
  console.log("✅ Contract factory created for MinimalForwarder");
  let forwarder;
  try {
    forwarder = await ForwarderFactory.deploy(gasSettings);
    console.log("✅ Deploy transaction initiated for MinimalForwarder");
  } catch (error) {
    throw new Error(`❌ MinimalForwarder deploy call failed: ${error.message}`);
  }
  console.log("📜 MinimalForwarder tx hash:", forwarder.deployTransaction ? forwarder.deployTransaction.hash : "N/A");
  try {
    await Promise.race([
      forwarder.deployed(),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error("MinimalForwarder deployment timed out")), 180000)
      ),
    ]);
    if (!forwarder.address) {
      throw new Error("❌ MinimalForwarder deployment failed: address is undefined");
    }
  } catch (error) {
    throw new Error(`❌ MinimalForwarder waitForDeployment failed: ${error.message}`);
  }
  console.log("✅ MinimalForwarder @", forwarder.address);

  // 6) Deploy RiderLedger
  console.log("⏳ Deploying RiderLedger...");
  const RiderLedgerFactory = await hre.ethers.getContractFactory("RiderLedger", deployer);
  let riderLedger;
  try {
    riderLedger = await RiderLedgerFactory.deploy(forwarder.address, gasSettings);
  } catch (error) {
    throw new Error(`❌ RiderLedger deploy call failed: ${error.message}`);
  }
  console.log("📜 RiderLedger tx hash:", riderLedger.deployTransaction ? riderLedger.deployTransaction.hash : "N/A");
  await riderLedger.deployed();
  console.log("✅ RiderLedger @", riderLedger.address);

  // 7) Deploy ExtendedRiderLedger
  const backendAddress = process.env.BACKEND_ADDRESS || deployer.address;
  console.log("⏳ Deploying ExtendedRiderLedger with backend:", backendAddress);
  const ExtendedRiderLedgerFactory = await hre.ethers.getContractFactory("ExtendedRiderLedger", deployer);
  let extendedLedger;
  try {
    extendedLedger = await ExtendedRiderLedgerFactory.deploy(forwarder.address, backendAddress, gasSettings);
  } catch (error) {
    throw new Error(`❌ ExtendedRiderLedger deploy call failed: ${error.message}`);
  }
  console.log("📜 ExtendedRiderLedger tx hash:", extendedLedger.deployTransaction ? extendedLedger.deployTransaction.hash : "N/A");
  await extendedLedger.deployed();
  console.log("✅ ExtendedRiderLedger @", extendedLedger.address);

  // 8) Deploy RiderLedgerPaymaster
  const relayHubAddress = process.env.GSN_RELAY_HUB_SEPOLIA;
  if (!relayHubAddress) {
    throw new Error("❌ GSN_RELAY_HUB_SEPOLIA not set in .env");
  }
  console.log("⏳ Deploying RiderLedgerPaymaster...");
  const PaymasterFactory = await hre.ethers.getContractFactory("RiderLedgerPaymaster", deployer);
  let paymaster;
  try {
    paymaster = await PaymasterFactory.deploy(
      relayHubAddress,
      riderLedger.address,
      extendedLedger.address,
      gasSettings
    );
  } catch (error) {
    throw new Error(`❌ RiderLedgerPaymaster deploy call failed: ${error.message}`);
  }
  console.log("📜 RiderLedgerPaymaster tx hash:", paymaster.deployTransaction ? paymaster.deployTransaction.hash : "N/A");
  await paymaster.deployed();
  console.log("✅ RiderLedgerPaymaster @", paymaster.address);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});