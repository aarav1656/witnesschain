import { ethers } from 'ethers';
import solc from 'solc';
import { readFileSync, writeFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

async function main() {
  const privateKey = '0x6235355857a54c5b167c370f8a6d8e29de2a7dc3086aff9fe6e03b5a3f7ebc79';
  const rpcUrl = 'https://sepolia.base.org';
  const provider = new ethers.JsonRpcProvider(rpcUrl);
  const wallet = new ethers.Wallet(privateKey, provider);

  console.log('Deploying from:', wallet.address);
  const balance = await provider.getBalance(wallet.address);
  console.log('Balance:', ethers.formatEther(balance), 'ETH');

  if (balance === 0n) {
    console.error('No ETH balance!');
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

  if (output.errors) {
    for (const e of output.errors) {
      if (e.severity === 'error') {
        console.error(e.formattedMessage);
        process.exit(1);
      } else {
        console.warn(e.formattedMessage);
      }
    }
  }

  const contract = output.contracts['WitnessChain.sol']['WitnessChain'];
  const abi = contract.abi;
  const bytecode = contract.evm.bytecode.object;

  console.log('Deploying WitnessChain contract to Base Sepolia...');
  const factory = new ethers.ContractFactory(abi, bytecode, wallet);
  const deployed = await factory.deploy();
  console.log('Transaction sent:', deployed.deploymentTransaction()?.hash);
  console.log('Waiting for confirmation...');
  await deployed.waitForDeployment();

  const address = await deployed.getAddress();
  console.log('\n✅ WitnessChain deployed to:', address);
  console.log('Network: Base Sepolia');
  console.log('TX Hash:', deployed.deploymentTransaction()?.hash);

  // Save deployment info
  const deployInfo = {
    address,
    network: 'base-sepolia',
    chainId: 84532,
    deployer: wallet.address,
    timestamp: new Date().toISOString(),
    txHash: deployed.deploymentTransaction()?.hash,
  };
  writeFileSync(
    join(__dirname, '..', 'deployment.json'),
    JSON.stringify(deployInfo, null, 2)
  );

  // Save ABI
  writeFileSync(
    join(__dirname, '..', 'contracts', 'WitnessChain.abi.json'),
    JSON.stringify(abi, null, 2)
  );

  console.log('\nDeployment info saved to deployment.json');
  console.log('ABI saved to contracts/WitnessChain.abi.json');
  console.log(`\nAdd to .env:\nWITNESS_CHAIN_CONTRACT_ADDRESS=${address}`);
}

main().catch(e => { console.error(e); process.exit(1); });
