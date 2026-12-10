"use client";
import { apiFetch } from "@/lib/api-fetch";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { ArrowLeft, ChefHat, ImagePlus, Plus, Utensils, Wine } from "lucide-react";
import type { RestaurantMenuItem } from "@repo/erp-core";
import { demoMenu } from "./WaiterPda";
import styles from "./RestaurantKitchen.module.css";

const euro = (value: number) => new Intl.NumberFormat("el-GR", { style: "currency", currency: "EUR" }).format(value);

export function RestaurantKitchen({ onBack }: { onBack: () => void }) {
  const [items, setItems] = useState<RestaurantMenuItem[]>(demoMenu);
  const [remote, setRemote] = useState(false);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("Mains");
  const [price, setPrice] = useState("");
  const [station, setStation] = useState<"kitchen" | "bar">("kitchen");
  const [search, setSearch] = useState("");
  const [busyItem, setBusyItem] = useState<string | null>(null);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const response = await apiFetch("/api/restaurant/menu", { cache: "no-store" });
        if (!response.ok) throw new Error("local menu");
        const data = await response.json();
        if (!active) return;
        setItems(data.items.map((item: { id: string; name: string; category: string; unit_price: string; kitchen_station: "kitchen" | "bar"; imageUrl?: string | null }) => ({
          id: item.id, name: item.name, category: item.category, unitPrice: Number(item.unit_price), kitchenStation: item.kitchen_station, available: true, imageUrl: item.imageUrl ?? null,
        })));
        setRemote(true);
      } catch {
        try {
          const localItems = window.localStorage.getItem("corfu-digital-erp-menu-items-v1");
          const localImages = window.localStorage.getItem("corfu-digital-erp-menu-images-v1");
          const savedItems = localItems ? JSON.parse(localItems) as RestaurantMenuItem[] : [];
          const images = localImages ? JSON.parse(localImages) as Record<string, string> : {};
          if (active) setItems([...demoMenu, ...savedItems.filter((item) => !demoMenu.some((sample) => sample.id === item.id))].map((item) => ({ ...item, imageUrl: images[item.id] ?? item.imageUrl ?? null })));
        } catch { /* use the demo menu */ }
      }
    })();
    return () => { active = false; };
  }, []);

  const refresh = async () => {
    const response = await apiFetch("/api/restaurant/menu", { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error ?? "Menu could not be refreshed.");
    setItems(data.items.map((item: { id: string; name: string; category: string; unit_price: string; kitchen_station: "kitchen" | "bar"; imageUrl?: string | null }) => ({
      id: item.id, name: item.name, category: item.category, unitPrice: Number(item.unit_price), kitchenStation: item.kitchen_station, available: true, imageUrl: item.imageUrl ?? null,
    })));
  };
  const filtered = useMemo(() => items.filter((item) => `${item.name} ${item.category} ${item.kitchenStation}`.toLowerCase().includes(search.toLowerCase())), [items, search]);
  const announce = (text: string) => { setNotice(text); window.setTimeout(() => setNotice(""), 2800); };
  const addItem = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const newItem: RestaurantMenuItem = { id: `local-menu-${Date.now()}`, name: name.trim(), category: category.trim(), unitPrice: Number(price), kitchenStation: station, available: true, imageUrl: null };
    if (!newItem.name || !newItem.category || !Number.isFinite(newItem.unitPrice) || newItem.unitPrice < 0) return;
    if (remote) {
      const response = await apiFetch("/api/restaurant/menu", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: newItem.name, category: newItem.category, unitPrice: newItem.unitPrice, kitchenStation: newItem.kitchenStation }) });
      const data = await response.json();
      if (!response.ok) { announce(data.error ?? "Menu item could not be added."); return; }
      await refresh();
    } else {
      const next = [...items, newItem];
      setItems(next);
      const localItems = next.filter((item) => !demoMenu.some((sample) => sample.id === item.id));
      window.localStorage.setItem("corfu-digital-erp-menu-items-v1", JSON.stringify(localItems));
    }
    setName(""); setPrice(""); announce("Menu item added.");
  };
  const uploadImage = async (item: RestaurantMenuItem, file?: File) => {
    if (!file) return;
    setBusyItem(item.id);
    try {
      if (remote) {
        const formData = new FormData();
        formData.set("image", file);
        const response = await apiFetch(`/api/restaurant/menu/${item.id}/image`, { method: "PUT", body: formData });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? "Photo upload failed.");
        await refresh();
      } else {
        if (file.size > 2 * 1024 * 1024) throw new Error("Use an image under 2 MB in local demo mode.");
        const imageUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader(); reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Image could not be read.")); reader.onerror = () => reject(new Error("Image could not be read.")); reader.readAsDataURL(file);
        });
        const next = items.map((candidate) => candidate.id === item.id ? { ...candidate, imageUrl } : candidate);
        setItems(next);
        const images = Object.fromEntries(next.filter((candidate) => candidate.imageUrl?.startsWith("data:")).map((candidate) => [candidate.id, candidate.imageUrl]));
        window.localStorage.setItem("corfu-digital-erp-menu-images-v1", JSON.stringify(images));
        const localItems = next.filter((candidate) => !demoMenu.some((sample) => sample.id === candidate.id));
        window.localStorage.setItem("corfu-digital-erp-menu-items-v1", JSON.stringify(localItems));
      }
      announce(`Photo saved for ${item.name}.`);
    } catch (error) { announce(error instanceof Error ? error.message : "Photo upload failed."); }
    finally { setBusyItem(null); }
  };

  return <main className={styles.shell}>
    <header className={styles.header}><button onClick={onBack} aria-label="Back to hospitality overview"><ArrowLeft size={17}/></button><span className={styles.logo}><ChefHat size={17}/></span><div><b>Kitchen · Menu studio</b><small>Manage dishes, stations and photos</small></div><span className={styles.live}>{remote ? "SHARED MENU" : "LOCAL DEMO"}</span></header>
    <div className={styles.content}>
      <section className={styles.heading}><div><span>HOSPITALITY · KITCHEN</span><h1>A menu people<br/>can picture.</h1><p>Add dishes and upload kitchen photos. The images appear directly on the waiter PDA menu.</p></div><label className={styles.search}><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search menu"/></label></section>
      <section className={styles.layout}>
        <form className={styles.addPanel} onSubmit={addItem}><div><span className={styles.kicker}>NEW MENU ITEM</span><h2>Add to the menu</h2><p>Choose the station that should receive the ticket.</p></div><label>Dish or drink<input required value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Kumquat cheesecake"/></label><div className={styles.formRow}><label>Category<input required value={category} onChange={(event) => setCategory(event.target.value)} placeholder="Desserts"/></label><label>Price (€)<input required type="number" min="0" step="0.01" value={price} onChange={(event) => setPrice(event.target.value)} placeholder="8.50"/></label></div><label>Ticket station<select value={station} onChange={(event) => setStation(event.target.value as "kitchen" | "bar")}><option value="kitchen">Kitchen</option><option value="bar">Bar</option></select></label><button className={styles.primary}><Plus size={15}/> Add menu item</button><small>Menu prices are stored as entered. VAT setup and fiscal receipt calculations are not configured.</small></form>
        <div className={styles.menuArea}><div className={styles.menuHeading}><div><span className={styles.kicker}>ACTIVE MENU</span><h2>{items.length} items <small>· {items.filter((item) => item.imageUrl).length} with photos</small></h2></div><span>{remote ? "Changes are shared with your branch" : "Local preview menu"}</span></div><div className={styles.cards}>{filtered.map((item) => <article className={styles.card} key={item.id}><div className={styles.photo}>{item.imageUrl ? <img src={item.imageUrl} alt={item.name}/> : <span>{item.kitchenStation === "bar" ? <Wine size={23}/> : <Utensils size={23}/>}<small>PHOTO NEEDED</small></span>}<label className={styles.upload} aria-label={`Upload photo for ${item.name}`}><ImagePlus size={14}/>{busyItem === item.id ? "Uploading…" : item.imageUrl ? "Replace photo" : "Upload photo"}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={busyItem === item.id} onChange={(event) => { void uploadImage(item, event.currentTarget.files?.[0]); event.currentTarget.value = ""; }}/></label></div><div className={styles.cardText}><div><span className={styles.category}>{item.category} · {item.kitchenStation === "bar" ? "BAR" : "KITCHEN"}</span><b>{item.name}</b></div><strong>{euro(item.unitPrice)}</strong></div></article>)}</div>{!filtered.length && <div className={styles.noItems}>No menu items match this search.</div>}</div>
      </section>
      <p className={styles.note}>Kitchen and bar staff can upload JPEG, PNG or WebP images up to 5 MB when the shared database is enabled. Local demo images are stored only in this browser.</p>
    </div>
    {notice && <div className={styles.toast}>{notice}<button onClick={() => setNotice("")}>×</button></div>}
  </main>;
}
