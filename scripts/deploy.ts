import { ethers } from "hardhat";

async function main() {
	const [deployer] = await ethers.getSigners();
	console.log("Deployer:", deployer.address);

	const maxSupply = ethers.parseUnits("1000000000", 18); // 1B CHEESE

	const CheeseToken = await ethers.getContractFactory("CheeseToken");
	const cheese = await CheeseToken.deploy(maxSupply, deployer.address);
	await cheese.waitForDeployment();
	console.log("CheeseToken:", await cheese.getAddress());

	const now = Math.floor(Date.now() / 1000);
	const startTime = now + 60; // starts in 1 min
	const endTime = startTime + 7 * 24 * 60 * 60; // 7 days
	const tokensPerEth = ethers.parseUnits("10000", 0); // 10,000 CHEESE per ETH
	const softCapWei = ethers.parseEther("10");
	const hardCapWei = ethers.parseEther("100");

	const CheesePresale = await ethers.getContractFactory("CheesePresale");
	const presale = await CheesePresale.deploy(
		deployer.address,
		await cheese.getAddress(),
		tokensPerEth,
		softCapWei,
		hardCapWei,
		startTime,
		endTime
	);
	await presale.waitForDeployment();
	console.log("CheesePresale:", await presale.getAddress());

	// Transfer token ownership to presale so it can mint on claim
	const tx = await cheese.transferOwnership(await presale.getAddress());
	await tx.wait();
	console.log("Transferred token ownership to presale");
}

main().catch((e) => {
	console.error(e);
	process.exit(1);
});
