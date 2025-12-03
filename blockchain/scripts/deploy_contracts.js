// deploy_contracts.js (ESM)
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import hre from 'hardhat';
const { network } = hre;

async function main() {
  console.log("Starting deployment...");
  
  // Connect to the selected network and get ethers helpers
  const { ethers } = await network.connect();
  
  // Get signers
  const [deployer, engine, regulator] = await ethers.getSigners();
  console.log(`Deploying contracts with account: ${deployer.address}`);
  
  // Deploy MeterRegistry
  const MeterRegistry = await ethers.getContractFactory("MeterRegistry");
  const meterRegistry = await MeterRegistry.deploy();
  await meterRegistry.waitForDeployment();
  console.log(`MeterRegistry deployed to: ${await meterRegistry.getAddress()}`);
  
  // Grant REGISTRAR_ROLE to deployer
  const REGISTRAR_ROLE = await meterRegistry.REGISTRAR_ROLE();
  await meterRegistry.grantRole(REGISTRAR_ROLE, deployer.address);
  console.log(`Granted REGISTRAR_ROLE to: ${deployer.address}`);
  
  // Deploy KWhToken
  const KWhToken = await ethers.getContractFactory("KWhToken");
  const kwhToken = await KWhToken.deploy();
  await kwhToken.waitForDeployment();
  console.log(`KWhToken deployed to: ${await kwhToken.getAddress()}`);
  
  // Deploy Escrow with KWhToken and deployer as admin
  const Escrow = await ethers.getContractFactory("Escrow");
  const escrow = await Escrow.deploy(await kwhToken.getAddress(), deployer.address);
  await escrow.waitForDeployment();
  console.log(`Escrow deployed to: ${await escrow.getAddress()}`);
  
  // Deploy Market with KWhToken, payment token (same as KWhToken for simplicity), engine, and regulator
  const Market = await ethers.getContractFactory("Market");
  const market = await Market.deploy(
    await kwhToken.getAddress(),
    await kwhToken.getAddress(), // Using same token for payment
    engine.address,
    regulator.address
  );
  await market.waitForDeployment();
  console.log(`Market deployed to: ${await market.getAddress()}`);
  
  // Grant MARKET_ROLE to market contract in Escrow
  const MARKET_ROLE = await escrow.MARKET_ROLE();
  await escrow.grantRole(MARKET_ROLE, await market.getAddress());
  console.log(`Granted MARKET_ROLE to Market contract in Escrow`);
  
  // Save deployment info to file
  const deploymentInfo = {
    network: network.name,
    timestamp: new Date().toISOString(),
    deployer: deployer.address,
    contracts: {
      meter_registry: await meterRegistry.getAddress(),
      kwh_token: await kwhToken.getAddress(),
      escrow: await escrow.getAddress(),
      market: await market.getAddress()
    },
    roles: {
      engine: engine.address,
      regulator: regulator.address
    }
  };
  
  // Create deployment directory if it doesn't exist
  const __filename = fileURLToPath(import.meta.url);
  const __dirname = path.dirname(__filename);
  const deployDir = path.join(__dirname, '../deployments');
  if (!fs.existsSync(deployDir)) {
    fs.mkdirSync(deployDir, { recursive: true });
  }
  
  // Write deployment info to file
  fs.writeFileSync(
    path.join(deployDir, `deployment-${network.name}.json`),
    JSON.stringify(deploymentInfo, null, 2)
  );
  
  // Also write to project root for easy access by Python code
  fs.writeFileSync(
    path.join(__dirname, '../../blockchain_config.json'),
    JSON.stringify({
      blockchain_config: {
        provider_url: "http://127.0.0.1:8545",
        chain_id: (network.config && network.config.chainId) || 31337
      },
      contract_addresses: {
        meter_registry: await meterRegistry.getAddress(),
        kwh_token: await kwhToken.getAddress(),
        escrow: await escrow.getAddress(),
        market: await market.getAddress()
      }
    }, null, 2)
  );
  
  console.log("Deployment complete! Configuration saved to blockchain_config.json");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });