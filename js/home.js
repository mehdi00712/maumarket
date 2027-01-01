import { db } from "./firebase-config.js";
import {
  collection,
  getDocs,
  limit,
  query,
  where
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";

/*
  Shows the real categories from Firestore on the homepage.
  If they cannot be loaded, the links already in index.html stay in place.
*/
const grid = document.getElementById("homeCategories");

if (grid) loadHomeCategories();

async function loadHomeCategories() {
  try {
    const snapshot = await getDocs(collection(db, "categories"));

    const categories = snapshot.docs
      .map((docSnap) => docSnap.data())
      .filter((category) => category.active !== false && category.name)
      .sort((a, b) =>
        Number(a.sortOrder || 0) - Number(b.sortOrder || 0) ||
        String(a.name).localeCompare(String(b.name))
      );

    if (categories.length === 0) return;

    grid.replaceChildren(...categories.map(({ name }) => {
      const link = document.createElement("a");
      link.href = `products.html?category=${encodeURIComponent(name)}`;
      link.textContent = name;
      return link;
    }));
  } catch (error) {
    console.warn("Homepage categories could not load:", error);
  }
}

const shelf = document.getElementById("homeProducts");

if (shelf) loadHomeProducts();

async function loadHomeProducts() {
  try {
    const snapshot = await getDocs(
      query(collection(db, "products"), where("active", "==", true), limit(100))
    );

    const products = snapshot.docs
      .map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }))
      .sort((a, b) => Number(b.createdAt?.seconds || 0) - Number(a.createdAt?.seconds || 0))
      .slice(0, 8);

    if (products.length === 0) {
      showShelfMessage("No products yet. New shops are joining, so check back soon.");
      return;
    }

    shelf.replaceChildren(...products.map(createShelfCard));
    showHeroProduct(products.find((product) => product.imageUrl));
  } catch (error) {
    console.warn("Homepage products could not load:", error);
    showShelfMessage("Products could not load. Refresh the page to try again.");
  }
}

function showHeroProduct(product) {
  const hero = document.getElementById("heroProduct");
  if (!hero || !product) return;

  const image = document.createElement("img");
  image.src = product.imageUrl;
  image.alt = product.title || "Product";

  const label = document.createElement("span");
  label.textContent = product.title || "New product";

  hero.href = `product-details.html?id=${encodeURIComponent(product.id)}`;
  hero.replaceChildren(image, label);
  hero.hidden = false;
}

function createShelfCard(product) {
  const link = document.createElement("a");
  link.className = "shelf-card";
  link.href = `product-details.html?id=${encodeURIComponent(product.id)}`;

  const photo = document.createElement("span");
  photo.className = "shelf-photo";

  if (product.imageUrl) {
    const image = document.createElement("img");
    image.src = product.imageUrl;
    image.alt = "";
    image.loading = "lazy";
    photo.append(image);
  } else {
    photo.textContent = "No photo yet";
  }

  const title = document.createElement("span");
  title.className = "shelf-title";
  title.textContent = product.title || "Untitled";

  const price = document.createElement("strong");
  const low = Number(product.minBuyerPrice || product.buyerPrice || product.price || 0);
  const high = Number(product.maxBuyerPrice || low);
  const amount = `Rs ${low.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
  price.textContent = high > low ? `From ${amount}` : amount;

  link.append(photo, title, price);
  return link;
}

function showShelfMessage(text) {
  const message = document.createElement("p");
  message.className = "muted";
  message.textContent = text;
  shelf.replaceChildren(message);
}
