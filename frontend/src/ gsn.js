// src/gsn.js
import { RelayProvider } from "@opengsn/provider";
import { ethers } from "ethers";

export async function getGSNSigner() {
  // Check if MetaMask or other wallet is installed
  const original = window.ethereum;
  if (!original) throw new Error("No wallet found");

  // Get deployed contract addresses from environment variables
  const paymasterAddress = process.env.REACT_APP_PAYMASTER_ADDRESS;
  if (!paymasterAddress) {
    throw new Error("Paymaster address not configured in environment variables");
  }

  // Configure GSN Provider for Sepolia
  const gsnProvider = await RelayProvider.newProvider({
    provider: original,
    config: {
      loggerConfiguration: { logLevel: 'debug' },
      paymasterAddress: paymasterAddress,
      auditorsCount: 0, // Reduce overhead for testing
      preferredRelays: [
        // Using the official GSN relayers for Sepolia
        "https://gsn-relays-sepolia.opengsn.org/",
        "https://gsn-relays-sepolia-v2.opengsn.org/",
      ],
      chainId: 11155111, // Sepolia chain ID
    }
  }).init();
  
  // Create and return an ethers.js signer that uses GSN
  const provider = new ethers.BrowserProvider(gsnProvider);
  return await provider.getSigner();
}