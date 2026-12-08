const sections = ["ትምህርቶች", "ማስታወቂያዎች", "ጥያቄና መልስ", "ቀጣይ ትምህርት"];

export default function Home() {
  return (
    <main className="mx-auto max-w-md p-5">
      <h1 className="text-3xl font-bold">ውሉደ ያሬድ</h1>
      <p className="mt-2 text-stone-600">እሁድ ቀን 8:00 ሰዓት ትምህርት አለ።</p>
      <ul className="mt-6 grid grid-cols-2 gap-3">
        {sections.map((name) => (
          <li key={name} className="rounded-xl border bg-white p-4 text-center">
            {name}
            <span className="mt-1 block text-xs text-stone-400">በቅርቡ</span>
          </li>
        ))}
      </ul>
    </main>
  );
}
