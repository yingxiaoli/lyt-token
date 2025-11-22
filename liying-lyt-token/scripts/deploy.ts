import { ethers } from "hardhat";

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Deploying LiyingToken with account:", deployer.address);

  const LiyingToken = await ethers.getContractFactory("LiyingToken");
  const token = await LiyingToken.deploy(1_000_000); // 100 万 LYT

  // ✅ ethers v6 写法：等待部署完成
  await token.waitForDeployment();

  // ✅ ethers v6 写法：获取合约地址
  const address = await token.getAddress();

  console.log("LiyingToken deployed to:", address);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});