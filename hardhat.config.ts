import { HardhatUserConfig } from "hardhat/config";
import "@nomicfoundation/hardhat-toolbox";
import "dotenv/config";

const infuraKey: string = process.env.INFURA_API_KEY as string;
const privateKey: string = process.env.PRIVATE_KEY ? (process.env.PRIVATE_KEY as string) : "";
const etherscanKey: string = process.env.ETHERSCAN_KEY ? (process.env.ETHERSCAN_KEY as string) : "";
const basescanKey: string = process.env.BASESCAN_KEY ? (process.env.BASESCAN_KEY as string) : "";
const bscscanKey: string = process.env.BSCSCAN_KEY ? (process.env.BSCSCAN_KEY as string) : "";

// Use accounts only if a proper private key is provided
const accounts: string[] = privateKey && privateKey.length === 64 ? [`0x${privateKey}`] : [];

const config: HardhatUserConfig = {
  solidity: {
    version: "0.8.28",
    settings: {
      optimizer: {
        enabled: true,
        runs: 100,
      },
      // viaIR: true,
    },
  },
  paths: {
    sources: "contracts/cheese",
    tests: "test",
    cache: "cache",
    artifacts: "artifacts",
  },
  networks: {
    sepolia: {
      url: `https://sepolia.infura.io/v3/${infuraKey}`,
      accounts,
    },
    mainnet: {
      url: `https://mainnet.infura.io/v3/${infuraKey}`,
      accounts,
    },
    base_sepolia: {
      url: "https://base-sepolia.blockpi.network/v1/rpc/public",
      accounts,
    },
    base_mainnet: {
      url: "https://mainnet.base.org",
      accounts,
    },
    holesky_testnet: {
      url: "https://ethereum-holesky-rpc.publicnode.com",
      accounts,
    },
    hardhat: {
      chainId: 31337,
    },
  },
  etherscan: {
    apiKey: {
      mainnet: etherscanKey,
      sepolia: etherscanKey,
      base_mainnet: basescanKey,
      base_sepolia: basescanKey,
      holesky: etherscanKey,
      bsc_testnet: bscscanKey
    },
  },
  gasReporter: {
    enabled: true,
  },
  sourcify: {
    enabled: true,
  },
};

export default config;