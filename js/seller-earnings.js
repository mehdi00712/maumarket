import { auth, db } from "./firebase-config.js";

import {
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";

import {
  collection,
  query,
  where,
  getDocs,
  doc,
  getDoc
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";

const sellerSales = document.getElementById("sellerSales");
const sellerEarnings = document.getElementById("sellerEarnings");
const sellerCommission = document.getElementById("sellerCommission");
const sellerEarningsOrders = document.getElementById("sellerEarningsOrders");

let currentUser = null;

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    window.location.href = "login.html";
    return;
  }

  currentUser = user;

  const userSnap = await getDoc(doc(db, "users", currentUser.uid));

  if (
    !userSnap.exists() ||
    userSnap.data().role !== "seller" ||
    userSnap.data().approved !== true ||
    userSnap.data().blocked === true
  ) {
    window.location.href = "dashboard.html";
    return;
  }

  await loadEarnings();
});

async function loadEarnings() {
  sellerEarningsOrders.innerHTML = "Loading earnings...";

  const q = query(
    collection(db, "orders"),
    where("sellerIds", "array-contains", currentUser.uid),
    where("paymentStatus", "==", "verified")
  );

  const snapshot = await getDocs(q);

  let orders = [];

  snapshot.forEach((docSnap) => {
    orders.push({
      id: docSnap.id,
      ...docSnap.data()
    });
  });

  orders.sort((a, b) => {
    const aTime = a.createdAt?.seconds || 0;
    const bTime = b.createdAt?.seconds || 0;
    return bTime - aTime;
  });

  let totalSales = 0;
  let totalEarnings = 0;
  let totalCommission = 0;

  sellerEarningsOrders.innerHTML = "";

  if (orders.length === 0) {
    sellerEarningsOrders.innerHTML = '<div class="work-empty"><h3>No paid orders yet</h3><p>Your sales appear here once the payment is confirmed.</p></div>';
  }

  orders.forEach((order) => {
    const sellerItems = (order.items || []).filter(item => item.sellerId === currentUser.uid);

    let sellerItemsTotal = 0;
    let orderEarnings = 0;

    /*
      The 10% commission is added on top of the seller price, so the seller
      keeps the full seller price. This matches admin-payouts.js.
    */
    sellerItems.forEach(item => {
      const quantity = Math.max(1, Number(item.quantity || 1));
      const rate = Number(item.commissionRate ?? order.commissionRate ?? 0.10);
      const buyerPrice = Number(item.buyerPrice || item.price || 0);
      const sellerPrice =
        Number(item.sellerPrice || 0) ||
        roundMoney(buyerPrice / (1 + rate));

      sellerItemsTotal += buyerPrice * quantity;
      orderEarnings += sellerPrice * quantity;
    });

    sellerItemsTotal = roundMoney(sellerItemsTotal);
    orderEarnings = roundMoney(orderEarnings);
    const orderCommission = roundMoney(sellerItemsTotal - orderEarnings);

    totalSales += sellerItemsTotal;
    totalCommission += orderCommission;
    totalEarnings += orderEarnings;

    const itemsText = sellerItems
      .map((item) => `${Number(item.quantity || 1)} × ${item.title || "Item"}`)
      .join(", ");

    const date = order.createdAt?.seconds
      ? new Date(order.createdAt.seconds * 1000).toLocaleDateString("en-GB", {
          day: "numeric",
          month: "short",
          year: "numeric"
        })
      : "";

    const div = document.createElement("article");
    div.className = "earn-row";

    div.innerHTML = `
      <div>
        <strong>${escapeHtml(itemsText || "Order")}</strong>
        <p>Order #${escapeHtml(order.id.slice(0, 8))} <span>${date}</span> <span>${escapeHtml(order.orderStatus || "")}</span></p>
      </div>
      <div class="earn-money">
        <strong>Rs ${formatMoney(orderEarnings)}</strong>
        <p>Customer paid Rs ${formatMoney(sellerItemsTotal)}</p>
      </div>
    `;

    sellerEarningsOrders.appendChild(div);
  });

  sellerSales.textContent = formatMoney(totalSales);
  sellerCommission.textContent = formatMoney(totalCommission);
  sellerEarnings.textContent = formatMoney(totalEarnings);
}

function formatMoney(value) {
  return roundMoney(value).toLocaleString("en-US");
}

function roundMoney(value) {
  return Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
