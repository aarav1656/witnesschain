import { ethers } from 'ethers';
import * as solc from 'solc';
import { readFileSync, writeFileSync } from 'fs';
import { join } from 'path';

async function main() {
  const privateKey = process.env.DEPLOYER_PRIVATE_KEY;
  if (!privateKey) {
    console.error('Set DEPLOYER_PRIVATE_KEY environment variable');
    process.exit(1);
  }

  const rpcUrl = process.env.BASE_SEPOLIA_RPC_URL || 'https://sepolia.base.org';
  const provider = new ethers.JsonRpcProvider(rpcUrl);
  const wallet = new ethers.Wallet(privateKey, provider);

  console.log('Deploying from:', wallet.address);
  const balance = await provider.getBalance(wallet.address);
  console.log('Balance:', ethers.formatEther(balance), 'ETH');

  if (balance === 0n) {
    console.error('No ETH balance. Get testnet ETH from https://www.coinbase.com/faucets/base-ethereum-goerli-faucet');
    process.exit(1);
  }

  // Read and compile contract
  const contractPath = join(__dirname, '..', 'contracts', 'WitnessChain.sol');
  const source = readFileSync(contractPath, 'utf-8');

  const input = {
    language: 'Solidity',
    sources: { 'WitnessChain.sol': { content: source } },
    settings: {
      outputSelection: { '*': { '*': ['abi', 'evm.bytecode'] } },
      optimizer: { enabled: true, runs: 200 },
    },
  };

  console.log('Compiling contract...');
  const output = JSON.parse(solc.compile(JSON.stringify(input)));

  if (output.errors?.some((e: any) => e.severity === 'error')) {
    console.error('Compilation errors:');
    output.errors.forEach((e: any) => console.error(e.formattedMessage));
    process.exit(1);
  }

  const contract = output.contracts['WitnessChain.sol']['WitnessChain'];
  const abi = contract.abi;
  const bytecode = contract.evm.bytecode.object;

  console.log('Deploying WitnessChain contract...');
  const factory = new ethers.ContractFactory(abi, bytecode, wallet);
  const deployed = await factory.deploy();
  await deployed.waitForDeployment();

  const address = await deployed.getAddress();
  console.log('WitnessChain deployed to:', address);
  console.log('Add to .env.local:');
  console.log(`WITNESS_CHAIN_CONTRACT_ADDRESS=${address}`);

  // Save deployment info
  const deployInfo = {
    address,
    network: 'base-sepolia',
    deployer: wallet.address,
    timestamp: new Date().toISOString(),
    txHash: deployed.deploymentTransaction()?.hash,
  };
  writeFileSync(
    join(__dirname, '..', 'deployment.json'),
    JSON.stringify(deployInfo, null, 2)
  );
  console.log('Deployment info saved to deployment.json');
}

main().catch(console.error);
