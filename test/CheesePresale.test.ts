import { expect } from "chai";
import { ethers } from "hardhat";
import { time, loadFixture } from "@nomicfoundation/hardhat-toolbox/network-helpers";

async function deployFixture() {
  const [deployer, alice] = await ethers.getSigners();

  const maxSupply = ethers.parseUnits("1000000000", 18);
  const CheeseToken = await ethers.getContractFactory("CheeseToken");
  const token = await CheeseToken.deploy(maxSupply, deployer.address);
  await token.waitForDeployment();

  const now = await time.latest();
  const startTime = now + 5;
  const endTime = startTime + 7 * 24 * 60 * 60;
  const tokensPerEth = 10_000n; // 10k per ETH
  const softCapWei = ethers.parseEther("1");
  const hardCapWei = ethers.parseEther("100");

  const Presale = await ethers.getContractFactory("CheesePresale");
  const presale = await Presale.deploy(
    deployer.address,
    await token.getAddress(),
    tokensPerEth,
    softCapWei,
    hardCapWei,
    startTime,
    endTime
  );
  await presale.waitForDeployment();

  // Transfer ownership to presale so it can mint on claim
  await (await token.transferOwnership(await presale.getAddress())).wait();

  return { deployer, alice, token, presale, tokensPerEth, startTime, endTime };
}

describe("CheesePresale", function () {
  it("allows buying and claiming when soft cap met", async function () {
    const { alice, presale, token, tokensPerEth, startTime, endTime } = await loadFixture(deployFixture);

    await time.increaseTo(startTime + 1);

    const oneEth = ethers.parseEther("1");
    await expect(presale.connect(alice).buy({ value: oneEth }))
      .to.emit(presale, "Contributed");

    // after end, claim
    await time.increaseTo(endTime + 1);

    const expectedTokens = (oneEth * tokensPerEth) / ethers.parseEther("1");

    await expect(presale.connect(alice).claim())
      .to.emit(presale, "Claimed")
      .withArgs(alice.address, expectedTokens);

    expect(await token.balanceOf(alice.address)).to.equal(expectedTokens);
  });

  it("refunds when soft cap not met", async function () {
    const [deployer] = await ethers.getSigners();

    // redeploy with high softcap
    const maxSupply = ethers.parseUnits("1000000000", 18);
    const Token = await ethers.getContractFactory("CheeseToken");
    const token = await Token.deploy(maxSupply, deployer.address);
    await token.waitForDeployment();

    const now = await time.latest();
    const startTime = now + 5;
    const endTime = startTime + 1000;
    const tokensPerEth = 10_000n;
    const softCapWei = ethers.parseEther("50"); // high soft cap not met
    const hardCapWei = ethers.parseEther("100");

    const Presale = await ethers.getContractFactory("CheesePresale");
    const presale = await Presale.deploy(
      deployer.address,
      await token.getAddress(),
      tokensPerEth,
      softCapWei,
      hardCapWei,
      startTime,
      endTime
    );
    await presale.waitForDeployment();

    await (await token.transferOwnership(await presale.getAddress())).wait();

    const [_deployer, bob] = await ethers.getSigners();

    await time.increaseTo(startTime + 1);

    const contribution = ethers.parseEther("1");
    await presale.connect(bob).buy({ value: contribution });

    await time.increaseTo(endTime + 1);

    const before = await ethers.provider.getBalance(bob.address);
    const tx = await presale.connect(bob).refund();
    const receipt = await tx.wait();
    const gasSpent = receipt ? receipt.gasUsed * (tx.gasPrice ?? 0n) : 0n;
    const after = await ethers.provider.getBalance(bob.address);

    expect(after + gasSpent).to.be.closeTo(before + contribution, ethers.parseEther("0.0001"));
  });
});