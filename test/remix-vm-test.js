// ทดสอบ RentalManager บน Remix VM (ethers v5 ใน Remix)
(async () => {
  const result = await remix.call('solidity', 'getCompilationResult');
  const art = result.data.contracts['contracts/RentalManager.sol'].RentalManager;
  const provider = new ethers.providers.Web3Provider(web3Provider);
  const accounts = await provider.listAccounts();
  const [L, T, A, X] = [0, 1, 2, 3].map((i) => provider.getSigner(i));
  const c = await (await new ethers.ContractFactory(art.abi, art.evm.bytecode.object, L).deploy()).deployed();
  const as = (s) => c.connect(s);
  const wait = async (tx) => (await tx).wait();
  let pass = 0, fail = 0;
  const check = (name, ok) => { ok ? pass++ : fail++; console.log((ok ? 'PASS ' : 'FAIL ') + name); };
  const reverts = async (name, call) => { try { await call(); check(name, false); } catch (e) { check(name, true); } };
  const rent = ethers.utils.parseEther('0.01');
  const dep = ethers.utils.parseEther('0.02');
  const half = dep.div(2);

  await wait(c.registerProperty('Room 101', rent, dep));
  await wait(c.registerProperty('Room 102', rent, dep));
  const now = (await provider.getBlock('latest')).timestamp;
  const end = Math.max(now, Math.floor(Date.now() / 1000)) + 40;
  await reverts('only owner creates agreement', () => as(X).callStatic.createAgreement(1, accounts[1], accounts[2], now, end, 2, 't'));
  await reverts('parties must differ', () => c.callStatic.createAgreement(1, accounts[0], accounts[2], now, end, 2, 't'));
  await wait(c.createAgreement(1, accounts[1], accounts[2], now, end, 2, 'no pets'));
  await wait(c.createAgreement(2, accounts[1], accounts[2], now, end, 2, 'no smoking'));

  for (const id of [1, 2]) {
    await reverts('#' + id + ' deposit before confirm rejected', () => as(T).callStatic.payDeposit(id, { value: dep }));
    await reverts('#' + id + ' stranger cannot confirm', () => as(X).callStatic.confirmAgreement(id));
    await wait(c.confirmAgreement(id));
    await wait(as(T).confirmAgreement(id));
    await reverts('#' + id + ' wrong deposit amount rejected', () => as(T).callStatic.payDeposit(id, { value: rent }));
    await wait(as(T).payDeposit(id, { value: dep }));
  }
  await reverts('occupied property cannot be rented again', () => c.callStatic.createAgreement(1, accounts[3], accounts[2], now, end, 1, 't'));
  await wait(as(T).payRent(1, 1, { value: rent }));
  await reverts('same period cannot be paid twice', () => as(T).callStatic.payRent(1, 1, { value: rent }));
  await reverts('invalid period rejected', () => as(T).callStatic.payRent(1, 3, { value: rent }));
  check('rent credited to landlord', (await c.credits(accounts[0])).eq(rent));
  await reverts('no settlement before end date', () => c.callStatic.proposeSettlement(1, half, 'damage'));

  console.log('waiting for agreement end...');
  await new Promise((r) => setTimeout(r, Math.max(0, end * 1000 - Date.now()) + 3000));
  await wait(c.registerProperty('tick', 1, 1)); // ให้เกิดบล็อกใหม่

  await reverts('cannot deduct more than deposit', () => c.callStatic.proposeSettlement(1, dep.add(1), 'x'));
  await reverts('deduction needs a reason', () => c.callStatic.proposeSettlement(1, half, ''));
  await wait(c.proposeSettlement(1, half, 'broken door'));
  await reverts('stranger cannot approve', () => as(X).callStatic.approveSettlement(1));
  await reverts('arbiter cannot act without dispute', () => as(A).callStatic.resolveDispute(1, 0, 'x'));
  await wait(as(T).openDispute(1, 'door was already broken'));
  await reverts('only arbiter resolves', () => c.callStatic.resolveDispute(1, half, 'x'));
  await reverts('arbiter cannot exceed claim', () => as(A).callStatic.resolveDispute(1, half.add(1), 'x'));
  await wait(as(A).resolveDispute(1, half.div(2), 'shared responsibility'));
  let a = await c.getAgreement(1);
  check('dispute closes agreement', a.status === 5 && a.depositHeld.eq(0));
  check('tenant credited remainder', (await c.credits(accounts[1])).eq(dep.sub(half.div(2))));
  check('property free again', (await c.getProperties())[0].activeAgreement.eq(0));

  await wait(c.proposeSettlement(2, 0, ''));
  a = await c.getAgreement(2);
  check('no deduction refunds in full', a.status === 5 && (await c.credits(accounts[1])).eq(dep.mul(2).sub(half.div(2))));
  await wait(as(T).withdraw());
  check('withdraw clears credit', (await c.credits(accounts[1])).eq(0));
  await reverts('cannot withdraw twice', () => as(T).callStatic.withdraw());
  check('history recorded', (await c.getHistory(1)).length === 9);
  check('contract holds only landlord credit', (await provider.getBalance(c.address)).eq(await c.credits(accounts[0])));
  console.log('TESTDONE pass=' + pass + ' fail=' + fail);
})().catch((e) => console.log('TESTERROR ' + e.message));
