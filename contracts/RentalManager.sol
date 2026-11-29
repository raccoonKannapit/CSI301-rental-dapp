// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// SmartLiving Property - ระบบสัญญาเช่าและเงินประกัน
/// ข้อมูลทุกอย่างบนเชนเป็นสาธารณะ ห้ามใส่ข้อมูลส่วนบุคคลในชื่อห้อง เงื่อนไข หรือเหตุผล
contract RentalManager {
    enum Status { Pending, AwaitingDeposit, Active, SettlementProposed, Disputed, Closed, Cancelled }
    enum Action { Created, Confirmed, DepositPaid, RentPaid, SettlementProposed, SettlementApproved, DisputeOpened, DisputeResolved, Closed, Cancelled }

    struct Property {
        uint256 id;
        address owner;
        string name;
        uint256 rent;    // ค่าเช่าต่องวด (wei)
        uint256 deposit; // เงินประกัน (wei)
        uint256 activeAgreement; // 0 = ว่าง
    }

    struct Agreement {
        uint256 id;
        uint256 propertyId;
        address landlord;
        address tenant;
        address arbiter; // ผู้มีอำนาจตัดสินข้อพิพาท
        uint256 startDate;
        uint256 endDate;
        uint256 periods;
        uint256 rent;
        uint256 deposit;
        string terms;
        Status status;
        bool landlordConfirmed;
        bool tenantConfirmed;
        uint256 depositHeld;
        uint256 deduction; // ยอดหักที่เสนอ หรือยอดตัดสินสุดท้าย
        string deductionReason;
    }

    struct Record {
        Action action;
        address actor;
        uint256 amount;
        uint256 period;
        uint256 time;
        string note;
    }

    uint256 public constant INSPECTION_PERIOD = 7 days;

    Property[] private _properties;
    Agreement[] private _agreements;
    mapping(uint256 => Record[]) private _history;
    mapping(uint256 => mapping(uint256 => bool)) public rentPaid;
    mapping(address => uint256[]) private _agreementsOf;
    mapping(address => uint256) public credits; // เงินที่รอให้เจ้าของกดถอน

    event HistoryRecorded(uint256 indexed agreementId, Action action, address indexed actor, uint256 amount);
    event PropertyRegistered(uint256 indexed propertyId, address indexed owner);
    event Withdrawn(address indexed account, uint256 amount);

    // 1. ลงทะเบียนทรัพย์สิน
    function registerProperty(string calldata name, uint256 rent, uint256 deposit) external {
        require(bytes(name).length > 0, "Name required");
        require(rent > 0 && deposit > 0, "Rent and deposit required");
        uint256 id = _properties.length + 1;
        _properties.push(Property(id, msg.sender, name, rent, deposit, 0));
        emit PropertyRegistered(id, msg.sender);
    }

    // 2. สร้างสัญญาเช่า
    function createAgreement(
        uint256 propertyId,
        address tenant,
        address arbiter,
        uint256 startDate,
        uint256 endDate,
        uint256 periods,
        string calldata terms
    ) external {
        Property storage p = _property(propertyId);
        require(msg.sender == p.owner, "Only property owner");
        require(p.activeAgreement == 0, "Property is occupied");
        require(tenant != address(0) && arbiter != address(0), "Invalid address");
        require(tenant != msg.sender && arbiter != msg.sender && arbiter != tenant, "Parties must differ");
        require(endDate > startDate && endDate > block.timestamp, "Invalid dates");
        require(periods > 0 && periods <= 60, "Periods must be 1-60");
        require(bytes(terms).length > 0, "Terms required");

        Agreement storage a = _agreements.push();
        a.id = _agreements.length;
        a.propertyId = propertyId;
        a.landlord = msg.sender;
        a.tenant = tenant;
        a.arbiter = arbiter;
        a.startDate = startDate;
        a.endDate = endDate;
        a.periods = periods;
        a.rent = p.rent;
        a.deposit = p.deposit;
        a.terms = terms;

        _agreementsOf[msg.sender].push(a.id);
        _agreementsOf[tenant].push(a.id);
        _agreementsOf[arbiter].push(a.id);
        _record(a.id, Action.Created, 0, 0, "");
    }

    // 3. ยืนยันสัญญา (ทั้งสองฝ่าย)
    function confirmAgreement(uint256 id) external {
        Agreement storage a = _agreement(id);
        require(a.status == Status.Pending, "Wrong status");
        if (msg.sender == a.landlord) {
            require(!a.landlordConfirmed, "Already confirmed");
            a.landlordConfirmed = true;
        } else {
            require(msg.sender == a.tenant, "Only landlord or tenant");
            require(!a.tenantConfirmed, "Already confirmed");
            a.tenantConfirmed = true;
        }
        _record(id, Action.Confirmed, 0, 0, "");

        if (a.landlordConfirmed && a.tenantConfirmed) {
            Property storage p = _property(a.propertyId);
            require(p.activeAgreement == 0, "Property is occupied");
            p.activeAgreement = id;
            a.status = Status.AwaitingDeposit;
        }
    }

    // ยกเลิกได้ก่อนวางเงินประกันเท่านั้น
    function cancelAgreement(uint256 id) external {
        Agreement storage a = _agreement(id);
        require(msg.sender == a.landlord || msg.sender == a.tenant, "Only landlord or tenant");
        require(a.status == Status.Pending || a.status == Status.AwaitingDeposit, "Wrong status");
        _release(a);
        a.status = Status.Cancelled;
        _record(id, Action.Cancelled, 0, 0, "");
    }

    // 4. ฝากเงินประกัน
    function payDeposit(uint256 id) external payable {
        Agreement storage a = _agreement(id);
        require(msg.sender == a.tenant, "Only tenant");
        require(a.status == Status.AwaitingDeposit, "Wrong status");
        require(msg.value == a.deposit, "Wrong amount");
        a.depositHeld = msg.value;
        a.status = Status.Active;
        _record(id, Action.DepositPaid, msg.value, 0, "");
    }

    // 5. ชำระค่าเช่าทีละงวด
    function payRent(uint256 id, uint256 period) external payable {
        Agreement storage a = _agreement(id);
        require(msg.sender == a.tenant, "Only tenant");
        require(
            a.status == Status.Active || a.status == Status.SettlementProposed || a.status == Status.Disputed,
            "Wrong status"
        );
        require(period >= 1 && period <= a.periods, "Invalid period");
        require(!rentPaid[id][period], "Period already paid");
        require(msg.value == a.rent, "Wrong amount");
        rentPaid[id][period] = true;
        credits[a.landlord] += msg.value;
        _record(id, Action.RentPaid, msg.value, period, "");
    }

    // 6. ตรวจสภาพห้องหลังหมดสัญญา แล้วเสนอยอดหัก (0 = คืนเต็มจำนวนทันที)
    function proposeSettlement(uint256 id, uint256 deduction, string calldata reason) external {
        Agreement storage a = _agreement(id);
        require(msg.sender == a.landlord, "Only landlord");
        require(a.status == Status.Active, "Wrong status");
        require(block.timestamp >= a.endDate, "Agreement not ended");
        require(deduction <= a.depositHeld, "Exceeds deposit");
        require(deduction == 0 || bytes(reason).length > 0, "Reason required");
        a.deduction = deduction;
        a.deductionReason = reason;
        a.status = Status.SettlementProposed;
        _record(id, Action.SettlementProposed, deduction, 0, reason);
        if (deduction == 0) _close(a);
    }

    function approveSettlement(uint256 id) external {
        Agreement storage a = _agreement(id);
        require(msg.sender == a.tenant, "Only tenant");
        require(a.status == Status.SettlementProposed, "Wrong status");
        _record(id, Action.SettlementApproved, a.deduction, 0, "");
        _close(a);
    }

    // 7. ข้อโต้แย้ง
    function openDispute(uint256 id, string calldata reason) external {
        Agreement storage a = _agreement(id);
        require(bytes(reason).length > 0, "Reason required");
        if (a.status == Status.SettlementProposed) {
            require(msg.sender == a.tenant || msg.sender == a.landlord, "Only landlord or tenant");
        } else {
            // เจ้าของห้องไม่ตรวจห้องภายใน 7 วัน ผู้เช่าส่งเรื่องได้ (ยอดหักจะเป็น 0)
            require(a.status == Status.Active, "Wrong status");
            require(msg.sender == a.tenant, "Only tenant");
            require(block.timestamp >= a.endDate + INSPECTION_PERIOD, "Inspection period not over");
        }
        a.status = Status.Disputed;
        _record(id, Action.DisputeOpened, 0, 0, reason);
    }

    function resolveDispute(uint256 id, uint256 deduction, string calldata note) external {
        Agreement storage a = _agreement(id);
        require(msg.sender == a.arbiter, "Only arbiter");
        require(a.status == Status.Disputed, "Wrong status");
        require(deduction <= a.deduction, "Exceeds claimed amount");
        require(bytes(note).length > 0, "Reason required");
        a.deduction = deduction;
        a.deductionReason = note;
        _record(id, Action.DisputeResolved, deduction, 0, note);
        _close(a);
    }

    function withdraw() external {
        uint256 amount = credits[msg.sender];
        require(amount > 0, "Nothing to withdraw");
        credits[msg.sender] = 0;
        (bool ok, ) = msg.sender.call{value: amount}("");
        require(ok, "Transfer failed");
        emit Withdrawn(msg.sender, amount);
    }

    // อ่านข้อมูล
    function getProperties() external view returns (Property[] memory) {
        return _properties;
    }

    function getAgreement(uint256 id) external view returns (Agreement memory) {
        return _agreement(id);
    }

    function getHistory(uint256 id) external view returns (Record[] memory) {
        return _history[id];
    }

    function getAgreementsOf(address account) external view returns (uint256[] memory) {
        return _agreementsOf[account];
    }

    // ภายใน
    function _property(uint256 id) private view returns (Property storage) {
        require(id >= 1 && id <= _properties.length, "Property not found");
        return _properties[id - 1];
    }

    function _agreement(uint256 id) private view returns (Agreement storage) {
        require(id >= 1 && id <= _agreements.length, "Agreement not found");
        return _agreements[id - 1];
    }

    function _release(Agreement storage a) private {
        Property storage p = _property(a.propertyId);
        if (p.activeAgreement == a.id) p.activeAgreement = 0;
    }

    function _close(Agreement storage a) private {
        uint256 held = a.depositHeld;
        a.depositHeld = 0;
        a.status = Status.Closed;
        credits[a.landlord] += a.deduction;
        credits[a.tenant] += held - a.deduction;
        _release(a);
        _record(a.id, Action.Closed, held - a.deduction, 0, "");
    }

    function _record(uint256 id, Action action, uint256 amount, uint256 period, string memory note) private {
        _history[id].push(Record(action, msg.sender, amount, period, block.timestamp, note));
        emit HistoryRecorded(id, action, msg.sender, amount);
    }
}
