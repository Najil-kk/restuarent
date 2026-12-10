const products = [
    {name:"Alfaham Mandi", price:220, tag:"Signature"},
    {name:"Chicken Biriyani", price:150, tag:"Dum Special"},
    {name:"Beef Biriyani", price:180, tag:"Dum Special"},
    {name:"Fried Rice", price:120},
    {name:"Chicken Fried Rice", price:160},
    {name:"Porotta", price:15},
    {name:"Chicken Curry", price:120},
    {name:"Beef Curry", price:150},
    {name:"Masala Dosa", price:60},
    {name:"Veg Meals", price:100},
    {name:"Fresh Lime", price:30},
    {name:"Tea", price:15},
    {name:"Coffee", price:25}
];
const GST_RATE = 0.05, SHOP = "TASTY RESTAURANT";
const BILLS_KEY = "tasty_bills", SEQ_KEY = "tasty_seq";

let cart = [], orderType = "Dine-in", lastAddedName = null;
const $ = id => document.getElementById(id);
const money = a => "₹" + Number(a).toFixed(2);
const esc = v => String(v).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

/* ---------- Storage ---------- */
function loadBills() { try { return JSON.parse(localStorage.getItem(BILLS_KEY)) || []; } catch (e) { return []; } }
function saveBills(b) { localStorage.setItem(BILLS_KEY, JSON.stringify(b)); }
function nextNo() { return (parseInt(localStorage.getItem(SEQ_KEY)) || 0) + 1; }
function toast(msg) { const t = $("toast"); t.textContent = msg; t.classList.add("show"); setTimeout(() => t.classList.remove("show"), 2200); }

/* ---------- Menu & Cart ---------- */
function showMenu() {
    $("menu").innerHTML = products.map((p, i) => `
        <div class="menu-item">
            <div>
                <strong>${esc(p.name)}</strong>
                ${p.tag ? `<span class="featured-tag">${esc(p.tag)}</span>` : ""}
                <br><span class="price">${money(p.price)}</span>
            </div>
            <button onclick="addItem(${i})">Add +</button>
        </div>`).join("");
}
function addItem(i) {
    const p = products[i], ex = cart.find(c => c.name === p.name);
    if (ex) ex.qty++; else cart.push({name:p.name, price:p.price, qty:1});
    lastAddedName = p.name;
    updateBill();
}
function changeQty(i, n) { cart[i].qty += n; if (cart[i].qty <= 0) cart.splice(i, 1); lastAddedName = null; updateBill(); }
function removeItem(i) { cart.splice(i, 1); lastAddedName = null; updateBill(); }

function totals() {
    const subtotal = cart.reduce((s, i) => s + i.price * i.qty, 0);
    const gst = subtotal * GST_RATE;
    const delivery = orderType === "Delivery" ? (parseFloat($("deliveryCharge").value) || 0) : 0;
    return {subtotal, gst, delivery, total: subtotal + gst + delivery};
}

function updateBill() {
    $("billItems").innerHTML = cart.length ? cart.map((it, i) => `
        <tr class="${it.name === lastAddedName ? "item-pop" : ""}">
            <td>${esc(it.name)}</td><td>${money(it.price)}</td>
            <td><button class="qty-btn" onclick="changeQty(${i},-1)">-</button>${it.qty}<button class="qty-btn" onclick="changeQty(${i},1)">+</button></td>
            <td>${money(it.price * it.qty)}</td>
            <td><button class="remove-btn" onclick="removeItem(${i})">✕</button></td>
        </tr>`).join("") : `<tr><td colspan="5" class="empty">No items added</td></tr>`;
    lastAddedName = null;
    const t = totals();
    $("subtotal").textContent = money(t.subtotal);
    $("gst").textContent = money(t.gst);
    $("deliveryAmt").textContent = money(t.delivery);
    $("grandTotal").textContent = money(t.total);
    $("billNo").textContent = "#" + nextNo();
}

/* ---------- Order type ---------- */
function setType(t) {
    orderType = t;
    document.querySelectorAll(".type-btn").forEach(b => b.classList.toggle("active", b.dataset.type === t));
    $("table").style.display = t === "Dine-in" ? "" : "none";
    $("address").style.display = t === "Delivery" ? "" : "none";
    $("deliveryCharge").style.display = t === "Delivery" ? "" : "none";
    $("deliveryRow").style.display = t === "Delivery" ? "" : "none";
    updateBill();
}

/* ---------- Save bill ---------- */
function cleanPhone(p) {
    const d = String(p || "").replace(/\D/g, "");
    return d.length === 10 ? "91" + d : d;
}

function saveCurrentBill() {
    if (!cart.length) { alert("Please add food items first!"); return null; }
    const customer = $("customer").value.trim();
    if (!customer) { alert("Please enter customer name!"); return null; }
    const phone = cleanPhone($("phone").value);
    const address = $("address").value.trim();
    if (orderType === "Delivery" && (!phone || !address)) { alert("Delivery needs phone number and address!"); return null; }

    const t = totals(), no = nextNo();
    const bill = {
        no, date: new Date().toISOString(), type: orderType, customer, phone,
        table: orderType === "Dine-in" ? ($("table").value.trim() || "N/A") : "",
        address: orderType === "Delivery" ? address : "",
        items: cart.map(i => ({...i})),
        subtotal: t.subtotal, gst: t.gst, delivery: t.delivery, total: t.total
    };
    const bills = loadBills(); bills.push(bill); saveBills(bills);
    localStorage.setItem(SEQ_KEY, no);
    resetForm();
    toast("Bill #" + no + " saved ✔");
    return bill;
}

function resetForm() {
    cart = [];
    ["customer","phone","table","address","deliveryCharge"].forEach(id => $(id).value = "");
    updateBill();
}

/* ---------- WhatsApp ---------- */
function waText(b) {
    const lines = [
        `*${SHOP}*`, `Bill No: #${b.no}`, `Date: ${new Date(b.date).toLocaleString()}`,
        `Order: ${b.type}` + (b.table ? ` (Table ${b.table})` : ""),
        `Customer: ${b.customer}`, b.address ? `Address: ${b.address}` : null, "",
        ...b.items.map(i => `${i.name} x${i.qty} = ${money(i.price * i.qty)}`), "",
        `Subtotal: ${money(b.subtotal)}`, `GST (5%): ${money(b.gst)}`,
        b.delivery ? `Delivery: ${money(b.delivery)}` : null,
        `*Grand Total: ${money(b.total)}*`, "", "Thank you! Visit again 🙏"
    ];
    return lines.filter(l => l !== null).join("\n");
}
function sendWhatsApp(b) {
    if (!b.phone) { alert("No phone number saved for this bill."); return; }
    window.open(`https://wa.me/${b.phone}?text=${encodeURIComponent(waText(b))}`, "_blank");
}

/* ---------- Print ---------- */
function printBill(b) {
    const receipt = `
    <div style="font-family:Arial;max-width:500px;margin:auto">
        <h2 style="text-align:center">${SHOP}</h2>
        <p style="text-align:center">Customer Bill #${b.no}</p><hr>
        <p>Type: ${esc(b.type)}${b.table ? " | Table: " + esc(b.table) : ""}</p>
        <p>Customer: ${esc(b.customer)}</p>
        ${b.phone ? `<p>Phone: ${esc(b.phone)}</p>` : ""}
        ${b.address ? `<p>Address: ${esc(b.address)}</p>` : ""}
        <p>Date: ${new Date(b.date).toLocaleString()}</p><hr>
        <table style="width:100%;border-collapse:collapse">
            <tr><th align="left">Item</th><th>Qty</th><th align="right">Amount</th></tr>
            ${b.items.map(i => `<tr><td>${esc(i.name)}</td><td align="center">${i.qty}</td><td align="right">${money(i.price * i.qty)}</td></tr>`).join("")}
        </table><hr>
        <p>Subtotal: ${money(b.subtotal)}</p>
        <p>GST (5%): ${money(b.gst)}</p>
        ${b.delivery ? `<p>Delivery: ${money(b.delivery)}</p>` : ""}
        <h3>Grand Total: ${money(b.total)}</h3><hr>
        <p style="text-align:center">Thank You! Visit Again.</p>
    </div>`;
    const win = window.open("", "_blank");
    if (!win) { alert("Please allow pop-ups to print the bill."); return; }
    win.document.write(`<!DOCTYPE html><html><head><title>Bill #${b.no}</title></head><body>${receipt}</body></html>`);
    win.document.close(); win.focus();
    setTimeout(() => { win.print(); win.close(); }, 300);
}

/* ---------- Reports ---------- */
function rangeStart(p) {
    const n = new Date(), d = new Date(n.getFullYear(), n.getMonth(), n.getDate());
    if (p === "today") return d;
    if (p === "week") { d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d; }
    if (p === "month") return new Date(n.getFullYear(), n.getMonth(), 1);
    if (p === "year") return new Date(n.getFullYear(), 0, 1);
    return new Date(0);
}
const inPeriod = (bills, p) => bills.filter(b => new Date(b.date) >= rangeStart(p));
const sum = bills => bills.reduce((s, b) => s + b.total, 0);

function renderReports() {
    const bills = loadBills();
    const labels = {today:"Today", week:"This Week", month:"This Month", year:"This Year", all:"Total Sale (All Time)"};
    $("stats").innerHTML = Object.keys(labels).map(p => {
        const list = inPeriod(bills, p);
        return `<div class="stat"><span>${labels[p]}</span><strong>${money(sum(list))}</strong><small>${list.length} bills</small></div>`;
    }).join("");

    const q = $("search").value.trim().toLowerCase();
    const list = inPeriod(bills, $("period").value).filter(b =>
        !q || b.customer.toLowerCase().includes(q) || b.phone.includes(q) || String(b.no) === q.replace("#", ""));

    $("breakdown").innerHTML = ["Dine-in","Pickup","Delivery"].map(t => {
        const l = list.filter(b => b.type === t);
        return `<div><strong>${t}</strong>: ${money(sum(l))} (${l.length})</div>`;
    }).join("") + `<div><strong>Total</strong>: ${money(sum(list))} (${list.length})</div>`;

    $("history").innerHTML = list.length ? list.slice().reverse().map(b => `
        <tr>
            <td>#${b.no}</td><td>${new Date(b.date).toLocaleString()}</td>
            <td>${esc(b.customer)}<br><small>${esc(b.phone)}</small></td>
            <td>${b.type}</td><td>${money(b.total)}</td>
            <td>
                <button class="row-btn" style="background:#25d366" onclick="histAction(${b.no},'wa')">WA</button>
                <button class="row-btn" style="background:#15803d" onclick="histAction(${b.no},'print')">Print</button>
                <button class="row-btn" style="background:#dc2626" onclick="histAction(${b.no},'del')">Del</button>
            </td>
        </tr>`).join("") : `<tr><td colspan="6" class="empty">No bills found</td></tr>`;
}

function histAction(no, act) {
    const bills = loadBills(), b = bills.find(x => x.no === no);
    if (!b) return;
    if (act === "wa") sendWhatsApp(b);
    if (act === "print") printBill(b);
    if (act === "del" && confirm("Delete bill #" + no + "?")) { saveBills(bills.filter(x => x.no !== no)); renderReports(); }
}

/* ---------- Export / Backup ---------- */
function download(name, content, type) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([content], {type}));
    a.download = name; a.click(); URL.revokeObjectURL(a.href);
}
function exportCSV() {
    const q = s => '"' + String(s).replace(/"/g, '""') + '"';
    const rows = [["Bill","Date","Type","Customer","Phone","Table","Address","Items","Subtotal","GST","Delivery","Total"]];
    loadBills().forEach(b => rows.push([b.no, new Date(b.date).toLocaleString(), b.type, b.customer, b.phone, b.table, b.address,
        b.items.map(i => i.name + " x" + i.qty).join("; "), b.subtotal.toFixed(2), b.gst.toFixed(2), b.delivery.toFixed(2), b.total.toFixed(2)]));
    download("bills-" + new Date().toISOString().slice(0,10) + ".csv", rows.map(r => r.map(q).join(",")).join("\n"), "text/csv");
}
function restoreBackup(file) {
    const r = new FileReader();
    r.onload = () => {
        try {
            const data = JSON.parse(r.result);
            if (!Array.isArray(data)) throw 0;
            saveBills(data);
            localStorage.setItem(SEQ_KEY, Math.max(0, ...data.map(b => b.no)));
            renderReports(); updateBill(); toast("Backup restored ✔");
        } catch (e) { alert("Invalid backup file!"); }
    };
    r.readAsText(file);
}

/* ---------- Events ---------- */
document.querySelectorAll(".tab").forEach(t => t.onclick = () => {
    document.querySelectorAll(".tab").forEach(x => x.classList.toggle("active", x === t));
    ["billing","reports"].forEach(id => $(id).classList.toggle("hidden", id !== t.dataset.tab));
    if (t.dataset.tab === "reports") renderReports();
});
document.querySelectorAll(".type-btn").forEach(b => b.onclick = () => setType(b.dataset.type));
$("deliveryCharge").oninput = updateBill;
$("btnSave").onclick = () => saveCurrentBill();
$("btnPrint").onclick = () => { const b = saveCurrentBill(); if (b) printBill(b); };
$("btnWA").onclick = () => { const b = saveCurrentBill(); if (b) { if (!b.phone) alert("Bill saved, but no WhatsApp number was entered."); else sendWhatsApp(b); } };
$("btnClear").onclick = () => { if (confirm("Are you sure you want to clear the bill?")) resetForm(); };
$("period").onchange = $("search").oninput = renderReports;
$("btnCSV").onclick = exportCSV;
$("btnBackup").onclick = () => download("bills-backup.json", JSON.stringify(loadBills(), null, 2), "application/json");
$("btnRestore").onclick = () => $("restoreFile").click();
$("restoreFile").onchange = e => e.target.files[0] && restoreBackup(e.target.files[0]);

showMenu();
setType("Dine-in");
