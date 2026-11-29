const AGREEMENT = "tuple(uint256 id, uint256 propertyId, address landlord, address tenant, address arbiter, uint256 startDate, uint256 endDate, uint256 periods, uint256 rent, uint256 deposit, string terms, uint8 status, bool landlordConfirmed, bool tenantConfirmed, uint256 depositHeld, uint256 deduction, string deductionReason)";
const ABI = [
  "function registerProperty(string name, uint256 rent, uint256 deposit)",
  "function createAgreement(uint256 propertyId, address tenant, address arbiter, uint256 startDate, uint256 endDate, uint256 periods, string terms)",
  "function confirmAgreement(uint256 id)",
  "function cancelAgreement(uint256 id)",
  "function payDeposit(uint256 id) payable",
  "function payRent(uint256 id, uint256 period) payable",
  "function proposeSettlement(uint256 id, uint256 deduction, string reason)",
  "function approveSettlement(uint256 id)",
  "function openDispute(uint256 id, string reason)",
  "function resolveDispute(uint256 id, uint256 deduction, string note)",
  "function withdraw()",
  "function credits(address) view returns (uint256)",
  "function rentPaid(uint256, uint256) view returns (bool)",
  "function getProperties() view returns (tuple(uint256 id, address owner, string name, uint256 rent, uint256 deposit, uint256 activeAgreement)[])",
  `function getAgreement(uint256 id) view returns (${AGREEMENT})`,
  "function getHistory(uint256 id) view returns (tuple(uint8 action, address actor, uint256 amount, uint256 period, uint256 time, string note)[])",
  "function getAgreementsOf(address account) view returns (uint256[])"
];
const STATUS = ["รอคู่สัญญายืนยัน", "รอวางเงินประกัน", "กำลังเช่า", "รอผู้เช่าอนุมัติยอดหัก", "มีข้อโต้แย้ง", "ปิดสัญญาแล้ว", "ยกเลิกแล้ว"];
const ACTIONS = ["สร้างสัญญา", "ยืนยันสัญญา", "วางเงินประกัน", "ชำระค่าเช่า", "เสนอผลตรวจห้อง", "อนุมัติยอดหัก", "เปิดข้อโต้แย้ง", "ตัดสินข้อโต้แย้ง", "ปิดสัญญา (ยอดคืนผู้เช่า)", "ยกเลิกสัญญา"];
const INSPECTION_SECONDS = 7 * 24 * 60 * 60;

const $ = (id) => document.getElementById(id);
const chainHex = "0x" + CONFIG.chainId.toString(16);
let wallet, account, writeContract, reader_;
let openId; // สัญญาที่กำลังแสดง

function readContract() {
  if (!reader_) {
    if (!ethers.isAddress(CONFIG.contractAddress)) throw new Error("ยังไม่ได้ตั้งค่า Contract Address ใน config.js");
    const provider = new ethers.JsonRpcProvider(CONFIG.rpcUrl, CONFIG.chainId, { staticNetwork: true });
    reader_ = new ethers.Contract(CONFIG.contractAddress, ABI, provider);
  }
  return reader_;
}

/* ---------- แสดงผล (ใช้ textContent เท่านั้น ป้องกันการแทรกโค้ด) ---------- */
function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}
function showStatus(message, isError = false) {
  $("status").textContent = message;
  $("status").className = isError ? "error" : "";
}
const REASONS = {
  "Only property owner": "เฉพาะเจ้าของห้องเท่านั้น",
  "Property is occupied": "ห้องนี้มีสัญญาที่ใช้งานอยู่",
  "Parties must differ": "เจ้าของห้อง ผู้เช่า และผู้ตัดสินต้องเป็นคนละ Wallet",
  "Invalid dates": "วันสิ้นสุดต้องอยู่หลังวันเริ่มต้นและยังไม่ผ่านไป",
  "Already confirmed": "คุณยืนยันแล้ว",
  "Wrong status": "สถานะสัญญาไม่รองรับการทำรายการนี้",
  "Wrong amount": "จำนวนเงินไม่ถูกต้อง",
  "Period already paid": "งวดนี้ชำระแล้ว",
  "Agreement not ended": "ยังไม่สิ้นสุดสัญญา",
  "Exceeds deposit": "ยอดหักเกินเงินประกันคงเหลือ",
  "Exceeds claimed amount": "ยอดตัดสินเกินยอดที่เจ้าของห้องเรียกหัก",
  "Reason required": "ต้องระบุเหตุผล",
  "Inspection period not over": "ยังไม่พ้นระยะตรวจห้อง 7 วัน",
  "Nothing to withdraw": "ไม่มีเงินรอถอน",
  "Agreement not found": "ไม่พบสัญญา"
};
function errorText(error) {
  if (error.code === "ACTION_REJECTED" || error.code === 4001) return "ยกเลิกรายการแล้ว";
  if (error.code === "INSUFFICIENT_FUNDS") return "ETH ในกระเป๋าไม่พอ";
  return REASONS[error.reason] || error.reason || error.shortMessage || error.message;
}
async function run(button, action) {
  if (button) button.disabled = true;
  try { await action(); }
  catch (error) { showStatus(errorText(error), true); }
  finally { if (button) button.disabled = false; }
}
const eth = (wei) => ethers.formatEther(wei) + " ETH";
const date = (seconds) => new Date(Number(seconds) * 1000).toLocaleString("th-TH");
const short = (address) => address.slice(0, 6) + "..." + address.slice(-4);
const same = (a, b) => !!a && !!b && a.toLowerCase() === b.toLowerCase();

function parseAmount(text, allowZero = false) {
  let value;
  try { value = ethers.parseEther(text.trim()); }
  catch { throw new Error("กรุณากรอกจำนวน ETH เป็นตัวเลข"); }
  if (value < 0n || (!allowZero && value === 0n)) throw new Error("จำนวนต้องมากกว่า 0");
  return value;
}

/* ---------- Wallet ---------- */
const announced = [];
window.addEventListener("eip6963:announceProvider", (e) => announced.push(e.detail));
window.dispatchEvent(new Event("eip6963:requestProvider"));
function findMetaMask() {
  const found = announced.find((d) => d.info.rdns === "io.metamask");
  if (found) return found.provider;
  return window.ethereum && window.ethereum.isMetaMask ? window.ethereum : null;
}
async function ensureSepolia() {
  if ((await wallet.request({ method: "eth_chainId" })) !== chainHex) {
    await wallet.request({ method: "wallet_switchEthereumChain", params: [{ chainId: chainHex }] });
  }
}
async function connect() {
  if (!wallet) {
    const found = findMetaMask();
    if (!found) throw new Error("ไม่พบ MetaMask กรุณาติดตั้งและเปิดใช้งานก่อน");
    wallet = found;
    wallet.on("accountsChanged", () => window.location.reload());
    wallet.on("chainChanged", () => window.location.reload());
  }
  await wallet.request({ method: "eth_requestAccounts" });
  await ensureSepolia();
  const signer = await new ethers.BrowserProvider(wallet).getSigner();
  account = await signer.getAddress();
  writeContract = new ethers.Contract(readContract().target, ABI, signer);
  reader_ = writeContract; // อ่านผ่าน node เดียวกับที่ส่ง transaction ข้อมูลจึงไม่ล้าหลัง
  $("account").textContent = account;
  await refresh();
  showStatus("เชื่อมต่อ MetaMask และ Smart Contract แล้ว");
}

// ตรวจด้วย staticCall ก่อน เพื่อแจ้งข้อผิดพลาดโดยไม่เสีย gas
async function send(method, args, value = 0n) {
  if (!writeContract) await connect();
  await ensureSepolia();
  const overrides = value ? { value } : {};
  await writeContract[method].staticCall(...args, overrides);
  showStatus("รอยืนยันใน MetaMask...");
  const tx = await writeContract[method](...args, overrides);
  showStatus("กำลังรอ transaction เข้าบล็อก...");
  await tx.wait();
  await refresh();
  showStatus("ทำรายการสำเร็จ");
}

async function refresh() {
  await loadProperties();
  if (account) $("credit").textContent = eth(await readContract().credits(account));
  if (openId) await showAgreement(openId);
}

/* ---------- 1. ห้องเช่า ---------- */
async function loadProperties() {
  const properties = await readContract().getProperties();
  const items = properties.map((p) => {
    const item = el("div", undefined, "item");
    const free = p.activeAgreement === 0n;
    item.append(
      el("strong", `#${p.id} ${p.name}`),
      el("span", free ? "ว่าง" : `มีผู้เช่า (สัญญา ${p.activeAgreement})`, "badge " + (free ? "ok" : "")),
      el("p", `ค่าเช่า ${eth(p.rent)} / งวด · ประกัน ${eth(p.deposit)}`),
      el("p", "เจ้าของ " + short(p.owner), "mono")
    );
    return item;
  });
  $("propertyList").replaceChildren(...(items.length ? items : [el("p", "ยังไม่มีห้องเช่า")]));

  const mine = properties.filter((p) => same(p.owner, account) && p.activeAgreement === 0n);
  $("agProperty").replaceChildren(...mine.map((p) => {
    const option = el("option", `#${p.id} ${p.name}`);
    option.value = p.id.toString();
    return option;
  }));
}

async function registerProperty() {
  await send("registerProperty", [$("propName").value.trim(), parseAmount($("propRent").value), parseAmount($("propDeposit").value)]);
  $("propertyForm").reset();
}

/* ---------- 2. สร้างสัญญา ---------- */
async function createAgreement() {
  if (!account) await connect();
  const propertyId = $("agProperty").value;
  if (!propertyId) throw new Error("คุณยังไม่มีห้องว่าง กรุณาลงทะเบียนห้องก่อน");
  const tenant = $("agTenant").value.trim();
  const arbiter = $("agArbiter").value.trim();
  if (!ethers.isAddress(tenant) || !ethers.isAddress(arbiter)) throw new Error("Wallet ไม่ถูกต้อง");
  const seconds = (id) => Math.floor(new Date($(id).value).getTime() / 1000);
  await send("createAgreement", [propertyId, tenant, arbiter, seconds("agStart"), seconds("agEnd"), $("agPeriods").value, $("agTerms").value.trim()]);
  $("agreementForm").reset();
  const ids = await readContract().getAgreementsOf(account);
  openTab("agreements");
  await showAgreement(ids[ids.length - 1]);
}

/* ---------- รายการและรายละเอียดสัญญา ---------- */
async function loadMine() {
  if (!account) await connect();
  const ids = await readContract().getAgreementsOf(account);
  const items = await Promise.all(ids.map(async (id) => {
    const a = await readContract().getAgreement(id);
    const role = same(a.landlord, account) ? "เจ้าของห้อง" : same(a.tenant, account) ? "ผู้เช่า" : "ผู้ตัดสิน";
    const button = el("button", `สัญญา ${id} · ${role} · ${STATUS[Number(a.status)]}`, "link");
    button.addEventListener("click", () => run(button, () => showAgreement(id)));
    return button;
  }));
  $("myList").replaceChildren(...(items.length ? items : [el("p", "ยังไม่มีสัญญาของ Wallet นี้")]));
}

function actionButton(label, action, className) {
  const button = el("button", label, className);
  button.type = "button";
  button.addEventListener("click", () => run(button, action));
  return button;
}
function field(label, placeholder) {
  const wrap = el("label", label);
  const input = el("input");
  input.placeholder = placeholder;
  input.maxLength = 200;
  wrap.append(input);
  return [wrap, input];
}

// ปุ่มที่แสดงขึ้นกับสถานะสัญญาและบทบาทของ Wallet ที่เชื่อมต่อ
function actionsFor(a, paid) {
  const box = el("div");
  const id = a.id;
  const status = Number(a.status);
  const isLandlord = same(a.landlord, account);
  const isTenant = same(a.tenant, account);
  const isArbiter = same(a.arbiter, account);
  const now = Math.floor(Date.now() / 1000);

  if (status === 0 && ((isLandlord && !a.landlordConfirmed) || (isTenant && !a.tenantConfirmed))) {
    box.append(actionButton("ยืนยันยอมรับเงื่อนไข", () => send("confirmAgreement", [id])));
  }
  if (status <= 1 && (isLandlord || isTenant)) {
    box.append(actionButton("ยกเลิกสัญญา", () => send("cancelAgreement", [id]), "danger"));
  }
  if (status === 1 && isTenant) {
    box.append(actionButton(`วางเงินประกัน ${eth(a.deposit)}`, () => send("payDeposit", [id], a.deposit)));
  }
  if (status >= 2 && status <= 4 && isTenant) {
    const next = paid.findIndex((p) => !p) + 1;
    if (next) box.append(actionButton(`ชำระค่าเช่างวด ${next} (${eth(a.rent)})`, () => send("payRent", [id, next], a.rent)));
  }
  if (status === 2 && isLandlord) {
    if (now < Number(a.endDate)) {
      box.append(el("p", "ตรวจสภาพห้องและเสนอยอดหักได้หลังสิ้นสุดสัญญา"));
    } else {
      const [amountLabel, amount] = field("ยอดหักจากเงินประกัน (ETH) ใส่ 0 เพื่อคืนเต็มจำนวน", "0");
      const [reasonLabel, reason] = field("เหตุผลการหัก", "เช่น ประตูเสียหาย");
      box.append(amountLabel, reasonLabel, actionButton("บันทึกผลตรวจห้อง", () =>
        send("proposeSettlement", [id, parseAmount(amount.value || "0", true), reason.value.trim()])));
    }
  }
  if (status === 3 && isTenant) {
    box.append(actionButton(`อนุมัติยอดหัก ${eth(a.deduction)}`, () => send("approveSettlement", [id])));
  }
  const lateInspection = status === 2 && isTenant && now >= Number(a.endDate) + INSPECTION_SECONDS;
  if ((status === 3 && (isTenant || isLandlord)) || lateInspection) {
    const [label, reason] = field("เหตุผลที่โต้แย้ง", "อธิบายสั้นๆ");
    box.append(label, actionButton("เปิดข้อโต้แย้ง", () => send("openDispute", [id, reason.value.trim()]), "danger"));
  }
  if (status === 4 && isArbiter) {
    const [amountLabel, amount] = field(`ยอดหักที่ตัดสิน (ไม่เกิน ${eth(a.deduction)})`, "0");
    const [noteLabel, note] = field("ผลการพิจารณา", "เหตุผลของคำตัดสิน");
    box.append(amountLabel, noteLabel, actionButton("บันทึกคำตัดสินและปล่อยเงิน", () =>
      send("resolveDispute", [id, parseAmount(amount.value || "0", true), note.value.trim()])));
  }
  if (!account) box.append(el("p", "เชื่อมต่อ MetaMask เพื่อทำรายการ"));
  return box;
}

async function showAgreement(id) {
  const [a, history, properties] = await Promise.all([
    readContract().getAgreement(id), readContract().getHistory(id), readContract().getProperties()
  ]);
  const paid = await Promise.all(Array.from({ length: Number(a.periods) }, (_, i) => readContract().rentPaid(id, i + 1)));
  openId = a.id;
  const status = Number(a.status);
  const card = el("div", undefined, "card");
  card.append(el("h2", `สัญญาเลขที่ ${a.id} · ${properties[Number(a.propertyId) - 1].name}`), el("span", STATUS[status], "badge ok"));

  const list = el("dl");
  const rows = [
    ["เจ้าของห้อง", `${a.landlord} ${a.landlordConfirmed ? "✔ ยืนยันแล้ว" : "รอยืนยัน"}`],
    ["ผู้เช่า", `${a.tenant} ${a.tenantConfirmed ? "✔ ยืนยันแล้ว" : "รอยืนยัน"}`],
    ["ผู้ตัดสินข้อพิพาท", a.arbiter],
    ["ระยะเวลา", `${date(a.startDate)} ถึง ${date(a.endDate)}`],
    ["ค่าเช่า", `${eth(a.rent)} x ${a.periods} งวด`],
    ["เงินประกัน", `${eth(a.deposit)} (คงอยู่ในสัญญา ${eth(a.depositHeld)})`],
    ["เงื่อนไข", a.terms]
  ];
  if (status >= 3 && status <= 5) rows.push([status === 5 ? "ยอดหักสุดท้าย" : "ยอดหักที่เสนอ", `${eth(a.deduction)} ${a.deductionReason}`]);
  rows.forEach(([key, value]) => list.append(el("dt", key), el("dd", value)));

  const periods = el("p");
  paid.forEach((done, i) => periods.append(el("span", `งวด ${i + 1}: ${done ? "ชำระแล้ว" : "ค้าง"}`, "badge " + (done ? "ok" : "bad"))));

  const log = el("div");
  history.forEach((h) => {
    const item = el("div", undefined, "item");
    const action = Number(h.action);
    const parts = [ACTIONS[action]];
    if (h.period) parts.push("งวด " + h.period);
    if (h.amount || action === 4 || action === 7 || action === 8) parts.push(eth(h.amount));
    item.append(el("strong", parts.join(" · ")), el("p", `${date(h.time)} · ${short(h.actor)}${h.note ? " · " + h.note : ""}`));
    log.append(item);
  });

  card.append(list, el("h3", "ค่าเช่า"), periods, actionsFor(a, paid), el("h3", "ประวัติธุรกรรม"), log);
  $("detail").replaceChildren(card);
}

/* ---------- เริ่มต้น ---------- */
function openTab(name) {
  document.querySelectorAll("nav button").forEach((b) => b.classList.toggle("active", b.dataset.tab === name));
  document.querySelectorAll(".tab").forEach((s) => (s.hidden = s.id !== "tab-" + name));
  showStatus("");
}
function onSubmit(formId, action) {
  $(formId).addEventListener("submit", (event) => {
    event.preventDefault();
    run(event.submitter, action);
  });
}
document.querySelectorAll("nav button").forEach((b) => b.addEventListener("click", () => openTab(b.dataset.tab)));
$("connect").addEventListener("click", (e) => run(e.target, connect));
$("withdraw").addEventListener("click", (e) => run(e.target, () => send("withdraw", [])));
$("loadMine").addEventListener("click", (e) => run(e.target, loadMine));
onSubmit("propertyForm", registerProperty);
onSubmit("agreementForm", createAgreement);
onSubmit("findForm", () => showAgreement($("findId").value));

run(null, async () => {
  $("etherscan").href = "https://sepolia.etherscan.io/address/" + CONFIG.contractAddress;
  await loadProperties();
});
