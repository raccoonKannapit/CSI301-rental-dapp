<div align="center">
  <img src="https://capsule-render.vercel.app/api?type=waving&amp;color=0:10263F,55:173F5F,100:2563A8&amp;height=210&amp;section=header&amp;text=SmartLiving%20Property&amp;fontSize=48&amp;fontColor=FFFFFF&amp;fontAlignY=35&amp;desc=Smart%20Property%20Rental%20and%20Deposit%20Management&amp;descSize=17&amp;descAlignY=56" alt="SmartLiving Property" />

  <h1>ระบบจัดการสัญญาเช่าอสังหาริมทรัพย์และเงินประกัน</h1>
  <p><strong>CSI301 · โจทย์ที่ 4 · กลุ่มที่ 6</strong></p>

  <p>
    <img src="https://img.shields.io/badge/Solidity-0.8.26-25344A?style=for-the-badge&amp;logo=solidity&amp;logoColor=white" alt="Solidity 0.8.26" />
    <img src="https://img.shields.io/badge/Ethereum-Sepolia-3E4E85?style=for-the-badge&amp;logo=ethereum&amp;logoColor=white" alt="Ethereum Sepolia" />
    <img src="https://img.shields.io/badge/JavaScript-173F5F?style=for-the-badge&amp;logo=javascript&amp;logoColor=F7DF1E" alt="JavaScript" />
    <img src="https://img.shields.io/badge/ethers.js-6.13.4-2563A8?style=for-the-badge" alt="ethers.js 6.13.4" />
    <img src="https://img.shields.io/badge/MetaMask-315681?style=for-the-badge&amp;logo=metamask&amp;logoColor=white" alt="MetaMask" />
  </p>

  <p>
    <a href="https://raccoonkannapit.github.io/CSI301-rental-dapp/"><strong>🌐 เปิดเว็บ</strong></a> ·
    <a href="#run-locally"><strong>🖥️ รันบนเครื่อง</strong></a> ·
    <a href="contracts/RentalManager.sol"><strong>📄 ซอร์สสัญญา</strong></a> ·
    <a href="https://sepolia.etherscan.io/address/0x0c43f5C97600246b2761d70F8dBDe2fAA82d436f#code"><strong>✅ สัญญาที่ Verify แล้ว</strong></a>
  </p>

  <div align="center">
  <h2>👥 กลุ่มที่ 6 · sec L004</h2>

  <table>
    <tr><th>รหัสนักศึกษา</th><th>ชื่อ–นามสกุล</th></tr>
    <tr><td align="center"><code>66088346</code></td><td>นายฤทธิพร ผึ่งผาย</td></tr>
    <tr><td align="center"><code>66088226</code></td><td>นายกันณพิช เบ้าศรี</td></tr>
    <tr><td align="center"><code>66092559</code></td><td>นายจริยธรรม มาสงค์</td></tr>
    <tr><td align="center"><code>66038668</code></td><td>นายสรชา ชายไพฑูรย์</td></tr>
  </table>
  </div>
</div>

---

## 🎓 เกี่ยวกับโครงการ

**SmartLiving Property** ใช้ Smart Contract บน Ethereum Sepolia เพื่อจัดการห้องเช่า สัญญาเช่า ค่าเช่า และเงินประกัน เจ้าของห้องกับผู้เช่ายืนยันเงื่อนไขด้วย Wallet ของตน เงินประกันถูกพักไว้ในสัญญา และหากมีข้อโต้แย้ง ผู้ตัดสินที่ระบุไว้จะบันทึกผลก่อนปล่อยเงิน

หน้าเว็บใช้ **HTML, CSS และ JavaScript** เชื่อมต่อสัญญาด้วย **ethers.js 6.13.4** โดยอ่านข้อมูลผ่าน Sepolia RPC และใช้ MetaMask สำหรับธุรกรรมที่เปลี่ยนข้อมูล

> [!NOTE]
> โปรเจกต์การศึกษา CSI301 ใช้ Sepolia testnet เท่านั้น ไม่มีเงินจริง ไม่ขอ seed phrase หรือ private key

## 🔗 ลิงก์โครงการ

| รายการ | ลิงก์ |
| :--- | :--- |
| 🌐 เว็บไซต์ | [SmartLiving Property บน GitHub Pages](https://raccoonkannapit.github.io/CSI301-rental-dapp/) |
| 💻 ซอร์สหน้าเว็บ | [index.html](index.html) · [app.js](app.js) · [style.css](style.css) |
| 📄 ซอร์สสัญญา | [RentalManager.sol](contracts/RentalManager.sol) |
| ✅ Contract Address บน Sepolia · Verified Exact Match | [`0x0c43f5C97600246b2761d70F8dBDe2fAA82d436f`](https://sepolia.etherscan.io/address/0x0c43f5C97600246b2761d70F8dBDe2fAA82d436f#code) |
| 🚀 ธุรกรรม Deploy | [ดูบน Sepolia Etherscan](https://sepolia.etherscan.io/tx/0x8966a4d0d7f2ba2db9e9e684c07614e5ff7bab10a372be5377108bc217f65fae) |
| ⚙️ ค่าการเชื่อมต่อ | [config.js](config.js) |
| 🧪 ชุดทดสอบ Remix VM | [remix-vm-test.js](test/remix-vm-test.js) |

## 🔄 ภาพรวมการทำงาน

```mermaid
flowchart TD
    A["เจ้าของห้องลงทะเบียนห้อง ค่าเช่า และเงินประกัน"] --> B["เจ้าของห้องสร้างสัญญาและระบุผู้ตัดสิน"]
    B --> C["เจ้าของห้องและผู้เช่ายืนยันด้วย Wallet"]
    C --> D["ผู้เช่าวางเงินประกันเข้า Smart Contract"]
    D --> E["ผู้เช่าชำระค่าเช่าทีละงวด"]
    E --> F["สิ้นสุดสัญญา เจ้าของห้องตรวจห้องและเสนอยอดหัก"]
    F -->|"ไม่หัก"| H["ปิดสัญญาและคืนเงิน"]
    F -->|"ผู้เช่าอนุมัติ"| H
    F -->|"โต้แย้ง"| G["ผู้ตัดสินพิจารณาและบันทึกผล"]
    G --> H
    H --> I["แต่ละฝ่ายกดถอนเงินเข้า Wallet"]
```

## 🧭 ขั้นตอนใช้งาน

| บทบาท | ขั้นตอน |
| :--- | :--- |
| **เจ้าของห้อง** | เชื่อมต่อ MetaMask บน Sepolia ลงทะเบียนห้องในแท็บ **ห้องเช่า** แล้วสร้างสัญญาในแท็บ **สร้างสัญญา** จากนั้นกดยืนยันเงื่อนไข |
| **ผู้เช่า** | เปิดแท็บ **สัญญา** กด **สัญญาของฉัน** ยืนยันเงื่อนไข วางเงินประกัน และชำระค่าเช่าทีละงวด |
| **ตรวจห้องและคืนเงิน** | หลังสิ้นสุดสัญญา เจ้าของห้องบันทึกยอดหักพร้อมเหตุผล (ใส่ 0 เพื่อคืนเต็มจำนวน) ผู้เช่าอนุมัติ หรือเปิดข้อโต้แย้ง |
| **ผู้ตัดสิน** | เปิดสัญญาที่มีข้อโต้แย้ง กำหนดยอดหักและบันทึกผลการพิจารณา |
| **รับเงิน** | ค่าเช่า ยอดหัก และเงินคืนจะเข้า **เงินรอถอน** ให้เจ้าของเงินกด **ถอนเงินเข้า Wallet** |

> [!IMPORTANT]
> - หักเงินประกันต้องมีเหตุผล และผู้เช่าอนุมัติ หรือผู้ตัดสินชี้ขาด
> - หักเกินเงินประกันคงเหลือไม่ได้ และผู้ตัดสินให้หักเกินยอดที่เรียกไม่ได้
> - หากเจ้าของห้องไม่บันทึกผลตรวจห้องภายใน 7 วันหลังสิ้นสุดสัญญา ผู้เช่าส่งเรื่องให้ผู้ตัดสินได้
> - ข้อมูลบนบล็อกเชนเป็นสาธารณะ ห้ามใส่ข้อมูลส่วนบุคคลในชื่อห้อง เงื่อนไข หรือเหตุผล

## ⚠️ ข้อจำกัด

- ยกเลิกสัญญาหลังวางเงินประกันแล้วไม่ได้
- หากผู้ตัดสินไม่ตัดสิน เงินประกันของสัญญาที่มีข้อโต้แย้งจะค้างอยู่ในสัญญา
- ค่าเช่าที่ค้างไม่ถูกหักอัตโนมัติ เจ้าของห้องต้องรวมในยอดหักพร้อมเหตุผล

<a name="run-locally"></a>

## 🛠️ รันบนเครื่อง

เปิด Terminal ในโฟลเดอร์ `rental-dapp` ที่มี `index.html` แล้วรันด้วย Python 3

```bash
python3 -m http.server 8000 --bind 127.0.0.1
```

เปิด `http://127.0.0.1:8000/` ตัวเว็บโหลดไลบรารีจาก CDN และอ่านข้อมูลจาก RPC ที่ระบุใน `config.js` การทำรายการต้องเชื่อม MetaMask บน Sepolia และใช้ Sepolia ETH สำหรับค่า Gas ค่าเช่า และเงินประกัน

## 🧪 ทดสอบบน Remix VM

1. นำเข้า `contracts/RentalManager.sol` และ `test/remix-vm-test.js` ใน Remix โดยใช้เส้นทางเดิม แล้วคอมไพล์ `RentalManager`
2. ใน **Deploy & Run Transactions** เลือก **Remix VM** ใช้การตั้งค่าสคริปต์ที่เปิด **ethers v5** แล้วคลิกขวาที่ `test/remix-vm-test.js` เลือก **Run**
3. ดูผลแต่ละกรณีเป็น `PASS` หรือ `FAIL` และผลรวม `TESTDONE` ใน Remix Terminal สคริปต์จะรอให้สัญญาทดสอบหมดอายุประมาณ 40 วินาที [คู่มือรันสคริปต์ใน Remix](https://remix-ide.readthedocs.io/en/latest/running_js_scripts.html)

## 🚀 Deploy และ Verify บน Sepolia

| ค่า | การตั้งค่าของสัญญาที่เผยแพร่ |
| :--- | :--- |
| สัญญา | `contracts/RentalManager.sol:RentalManager` |
| Solidity | `0.8.26+commit.8a97fa7a` |
| Optimizer | ปิด |
| EVM Version | default |
| เครือข่าย | Ethereum Sepolia · Chain ID `11155111` |
| Constructor arguments | ไม่มี |

หากต้อง Deploy สัญญาใหม่ ให้คอมไพล์ด้วยค่าตามตารางใน Remix แล้วเลือก **Browser Extension → Sepolia Testnet - MetaMask** ในหน้า **Deploy & Run** เมื่อ Verify เสร็จ ให้เปลี่ยนค่า `contractAddress` ใน `config.js` เป็นที่อยู่สัญญาใหม่ [เปิด Remix IDE](https://remix.ethereum.org/) · [คู่มือ Verify ด้วย Remix](https://docs.etherscan.io/contract-verification/verify-with-remix)

<div align="center">
  <img src="https://capsule-render.vercel.app/api?type=waving&amp;color=0:10263F,55:173F5F,100:2563A8&amp;height=110&amp;section=footer" alt="" />
</div>
