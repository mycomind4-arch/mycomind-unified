const finite = (value, fallback = 0) => Number.isFinite(value) ? value : fallback;
const asSet = (value) => new Set((Array.isArray(value) ? value : value == null ? [] : [value]).map(String));
const dateValue = (value) => { const time = Date.parse(value ?? ""); return Number.isFinite(time) ? time : 0; };
const textOf = (p) => [p.title,p.description,...(p.tags ?? []),p.brand,p.shop?.name,p.shopName,p.category?.name,p.categoryName].filter(Boolean).join(" ").toLowerCase();

/** Filter, sort and paginate a product collection. Prices are integer minor units. */
export function filterCatalog(products, filters = {}) {
  const terms = String(filters.q ?? "").toLowerCase().trim().split(/\s+/).filter(Boolean);
  const categories = asSet(filters.categories ?? filters.category), conditions = asSet(filters.conditions ?? filters.condition);
  const shops = asSet(filters.shops ?? filters.shop), tags = asSet(filters.tags);
  let rows = (products ?? []).filter(p => p && p.status !== "deleted" && p.status !== "draft");
  rows = rows.filter(p => { const hay = textOf(p); return terms.every(term => hay.includes(term)); });
  if (categories.size) rows = rows.filter(p => categories.has(String(p.category?.slug ?? p.categorySlug ?? p.category_id ?? "")));
  if (conditions.size) rows = rows.filter(p => conditions.has(String(p.condition ?? "")));
  if (shops.size) rows = rows.filter(p => shops.has(String(p.shop?.slug ?? p.shopSlug ?? p.shop_id ?? "")));
  if (tags.size) rows = rows.filter(p => (p.tags ?? []).some(tag => tags.has(String(tag))));
  if (Number.isFinite(filters.minPriceCents)) rows = rows.filter(p => finite(p.price_cents) >= filters.minPriceCents);
  if (Number.isFinite(filters.maxPriceCents)) rows = rows.filter(p => finite(p.price_cents) <= filters.maxPriceCents);
  if (Number.isFinite(filters.rating)) rows = rows.filter(p => finite(p.rating_avg) >= filters.rating);
  if (filters.inStock) rows = rows.filter(p => finite(p.stock) > 0);
  if (filters.onSale) rows = rows.filter(p => Number.isFinite(p.compare_at_price_cents) && p.compare_at_price_cents > finite(p.price_cents));
  const newest = (a,b) => dateValue(b.created_at)-dateValue(a.created_at);
  rows.sort((a,b) => {
    switch (filters.sort ?? "featured") {
      case "price-asc": return finite(a.price_cents)-finite(b.price_cents) || newest(a,b);
      case "price-desc": return finite(b.price_cents)-finite(a.price_cents) || newest(a,b);
      case "rating": return finite(b.rating_avg)-finite(a.rating_avg) || newest(a,b);
      case "reviews": return finite(b.review_count)-finite(a.review_count) || newest(a,b);
      case "newest": return newest(a,b);
      default: return Number(Boolean(b.is_featured))-Number(Boolean(a.is_featured)) || finite(b.rating_avg)-finite(a.rating_avg) || newest(a,b);
    }
  });
  const perPage = Math.max(1,Math.min(100,Math.floor(finite(filters.perPage,12))));
  const pageCount = Math.max(1,Math.ceil(rows.length/perPage));
  const page = Math.min(pageCount,Math.max(1,Math.floor(finite(filters.page,1))));
  return {items:rows.slice((page-1)*perPage,page*perPage),total:rows.length,page,perPage,pageCount};
}

/** Calculate totals from trusted product records, never client-submitted prices. */
export function calculateOrderTotals({items,products,flatShippingCents=0,freeShippingThresholdCents=Infinity}={}) {
  if (!Array.isArray(items) || !items.length) throw new Error("Order must contain at least one item.");
  const map = new Map((products ?? []).map(p => [String(p.id),p]));
  const resolved = items.map(line => {
    const product = map.get(String(line.product_id));
    if (!product || product.status !== "active") throw new Error("A product is unavailable.");
    if (!Number.isSafeInteger(line.quantity) || line.quantity < 1) throw new Error("Quantity must be a positive integer.");
    if (!Number.isSafeInteger(product.price_cents) || product.price_cents < 0) throw new Error("Product price is invalid.");
    if (!Number.isSafeInteger(product.stock) || product.stock < line.quantity) throw new Error("Insufficient stock.");
    return {product_id:String(product.id),quantity:line.quantity,unit_price_cents:product.price_cents,line_total_cents:product.price_cents*line.quantity,free_shipping:Boolean(product.free_shipping)};
  });
  const subtotalCents = resolved.reduce((sum,line)=>sum+line.line_total_cents,0);
  if (!Number.isSafeInteger(subtotalCents)) throw new Error("Order total exceeds safe numeric range.");
  const shippingCents = resolved.every(line=>line.free_shipping) || subtotalCents>=freeShippingThresholdCents ? 0 : Math.max(0,Math.floor(finite(flatShippingCents)));
  return {items:resolved,subtotalCents,shippingCents,totalCents:subtotalCents+shippingCents,currency:"USD"};
}

/** Derive aggregate order status from per-item fulfillment states. */
export function deriveOrderStatus(items=[]) {
  if (!items.length) return "paid";
  const states=items.map(item=>item.fulfillment_status);
  if (states.every(s=>s==="cancelled")) return "cancelled";
  if (states.every(s=>s==="delivered")) return "delivered";
  if (states.some(s=>s==="shipped"||s==="delivered")) return "shipped";
  if (states.some(s=>s==="processing")) return "processing";
  return "paid";
}

/** Return a rounded rating aggregate without mutating source records. */
export function aggregateRating(reviews=[]) {
  const valid=reviews.filter(r=>Number.isFinite(r.rating)&&r.rating>=1&&r.rating<=5);
  const average=valid.length?valid.reduce((sum,r)=>sum+r.rating,0)/valid.length:0;
  return {average:Math.round(average*10)/10,count:valid.length};
}

/** Validate a requested role against the authenticated actor's allowed roles. */
export function assertRole(actor,allowedRoles) {
  if (!actor) throw new Error("Authentication required.");
  if (actor.status==="banned") throw new Error("Account is suspended.");
  if (!allowedRoles.includes(actor.role)) throw new Error("Forbidden.");
  return actor;
}

/** Produce a stock-decrement plan; apply it only inside a database transaction. */
export function planInventoryDecrement(items,products) {
  const map=new Map((products??[]).map(p=>[String(p.id),p])), quantities=new Map();
  for (const item of items??[]) {
    if (!Number.isSafeInteger(item.quantity)||item.quantity<1) throw new Error("Quantity must be a positive integer.");
    const id=String(item.product_id); quantities.set(id,(quantities.get(id)??0)+item.quantity);
  }
  return [...quantities].map(([productId,quantity])=>{
    const product=map.get(productId);
    if (!product||product.status!=="active") throw new Error("A product is unavailable.");
    if (!Number.isSafeInteger(product.stock)||product.stock<quantity) throw new Error("Insufficient stock.");
    return {productId,quantity,stockAfter:product.stock-quantity};
  });
}
