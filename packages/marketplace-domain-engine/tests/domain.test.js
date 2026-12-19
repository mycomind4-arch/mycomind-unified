import test from "node:test";
import assert from "node:assert/strict";
import {aggregateRating,assertRole,calculateOrderTotals,deriveOrderStatus,filterCatalog,planInventoryDecrement} from "../src/index.js";
const products=[
{id:"a",title:"Vintage Nikon Camera",description:"35mm film body",tags:["camera"],categorySlug:"cameras",shopSlug:"north",condition:"good",status:"active",price_cents:12000,compare_at_price_cents:15000,rating_avg:4.8,review_count:12,stock:2,is_featured:true,created_at:"2025-01-02"},
{id:"b",title:"Canon Lens",description:"50mm prime",tags:["lens"],categorySlug:"lenses",shopSlug:"south",condition:"new",status:"active",price_cents:8000,rating_avg:4.2,review_count:4,stock:0,created_at:"2025-01-01"},
{id:"c",title:"Draft Camera",tags:["camera"],status:"draft",price_cents:100,stock:1}];
test("search matches all terms and excludes drafts",()=>assert.deepEqual(filterCatalog(products,{q:"vintage camera"}).items.map(p=>p.id),["a"]));
test("filters category, condition, shop and tags",()=>assert.deepEqual(filterCatalog(products,{category:"lenses",condition:"new",shop:"south",tags:["lens"]}).items.map(p=>p.id),["b"]));
test("filters price, rating, stock and sale",()=>assert.deepEqual(filterCatalog(products,{minPriceCents:10000,rating:4.5,inStock:true,onSale:true}).items.map(p=>p.id),["a"]));
test("sorts ascending by price",()=>assert.deepEqual(filterCatalog(products,{sort:"price-asc"}).items.map(p=>p.id),["b","a"]));
test("paginates and clamps page",()=>{const r=filterCatalog(products,{perPage:1,page:99});assert.equal(r.page,2);assert.equal(r.pageCount,2);assert.equal(r.items[0].id,"b");});
test("featured products sort first",()=>assert.equal(filterCatalog(products).items[0].id,"a"));
test("calculates trusted-price order totals",()=>{const r=calculateOrderTotals({items:[{product_id:"a",quantity:2}],products,flatShippingCents:800,freeShippingThresholdCents:99999});assert.equal(r.subtotalCents,24000);assert.equal(r.shippingCents,800);assert.equal(r.totalCents,24800);});
test("applies free shipping threshold",()=>assert.equal(calculateOrderTotals({items:[{product_id:"a",quantity:1}],products,flatShippingCents:800,freeShippingThresholdCents:10000}).shippingCents,0));
test("rejects unavailable products",()=>assert.throws(()=>calculateOrderTotals({items:[{product_id:"c",quantity:1}],products}),/unavailable/));
test("rejects insufficient stock",()=>assert.throws(()=>calculateOrderTotals({items:[{product_id:"a",quantity:3}],products}),/stock/));
test("rejects fractional quantities",()=>assert.throws(()=>calculateOrderTotals({items:[{product_id:"a",quantity:1.5}],products}),/integer/));
test("derives fulfillment status",()=>{assert.equal(deriveOrderStatus([{fulfillment_status:"cancelled"}]),"cancelled");assert.equal(deriveOrderStatus([{fulfillment_status:"delivered"}]),"delivered");assert.equal(deriveOrderStatus([{fulfillment_status:"shipped"},{fulfillment_status:"processing"}]),"shipped");assert.equal(deriveOrderStatus([{fulfillment_status:"processing"}]),"processing");});
test("aggregates valid ratings and ignores invalid values",()=>assert.deepEqual(aggregateRating([{rating:5},{rating:4},{rating:0}]),{average:4.5,count:2}));
test("role guard rejects missing, banned and unauthorized actors",()=>{assert.throws(()=>assertRole(null,["owner"]),/Authentication/);assert.throws(()=>assertRole({role:"owner",status:"banned"},["owner"]),/suspended/);assert.throws(()=>assertRole({role:"buyer"},["owner"]),/Forbidden/);});
test("inventory plan aggregates duplicate lines",()=>assert.deepEqual(planInventoryDecrement([{product_id:"a",quantity:1},{product_id:"a",quantity:1}],products),[{productId:"a",quantity:2,stockAfter:0}]));
test("inventory plan rejects over-reservation",()=>assert.throws(()=>planInventoryDecrement([{product_id:"a",quantity:3}],products),/stock/));
