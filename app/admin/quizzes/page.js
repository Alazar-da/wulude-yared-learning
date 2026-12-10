'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '../../../lib/supabase/client';

const AI_PROMPT = `ከዚህ ትምህርት 5 የምርጫ ጥያቄዎችን (MCQ) በአማርኛ አውጣ። ውጤቱን በዚህ JSON ቅርጽ ብቻ ስጠኝ:
[
  {
    "question": "ጥያቄው...",
    "options": ["ሀ. ...", "ለ. ...", "ሐ. ...", "መ. ..."],
    "correct_index": 0,
    "explanation": "አጭር ማብራሪያ..."
  }
]`;

export default function AdminQuizzesPage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [userId, setUserId] = useState(null);
  const [quizzes, setQuizzes] = useState([]);
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [postId, setPostId] = useState('');
  const [jsonText, setJsonText] = useState('');
  const [manualQuestions, setManualQuestions] = useState([
    { question: '', options: ['', '', '', ''], correct_index: 0, explanation: '' },
  ]);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [saving, setSaving] = useState(false);

  async function loadAll() {
    setLoading(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { router.replace('/login'); return; }
    setUserId(user.id);

    const { data: me } = await supabase.from('members').select('status, role').eq('id', user.id).single();
    if (!me || me.status !== 'approved' || !['teacher', 'admin', 'main_admin'].includes(me.role)) {
      router.replace('/');
      return;
    }

    const [{ data: qz }, { data: ps }] = await Promise.all([
      supabase.from('quizzes').select('id, title, published, created_at').order('created_at', { ascending: false }),
      supabase.from('posts').select('id, title').order('created_at', { ascending: false }).limit(20),
    ]);
    setQuizzes(qz || []);
    setPosts(ps || []);
    setLoading(false);
  }

  useEffect(() => { loadAll(); }, []);

  function importFromJson() {
    setErr('');
    try {
      const cleaned = jsonText.replace(/```json|```/g, '').trim();
      const parsed = JSON.parse(cleaned);
      if (!Array.isArray(parsed) || !parsed.length) throw new Error();
      const normalized = parsed.map((q) => ({
        question: String(q.question || ''),
        options: Array.isArray(q.options) ? q.options.slice(0, 4).map(String) : ['', '', '', ''],
        correct_index: Number(q.correct_index) || 0,
        explanation: String(q.explanation || ''),
      }));
      setManualQuestions(normalized);
      setMsg(`${normalized.length} ጥያቄዎች ከ AI JSON ገብተዋል! ከታች አረጋግጠህ አስቀምጥ።`);
    } catch {
      setErr('JSON ትክክል አይደለም። ከ AI የመጣውን [...] ክፍል ብቻ ገልብጠው።');
    }
  }

  function addEmptyQuestion() {
    setManualQuestions((prev) => [
      ...prev,
      { question: '', options: ['', '', '', ''], correct_index: 0, explanation: '' },
    ]);
  }

  function updateQ(idx, field, val) {
    setManualQuestions((prev) => prev.map((q, i) => (i === idx ? { ...q, [field]: val } : q)));
  }

  function updateOpt(qIdx, oIdx, val) {
    setManualQuestions((prev) =>
      prev.map((q, i) =>
        i === qIdx ? { ...q, options: q.options.map((o, j) => (j === oIdx ? val : o)) } : q
      )
    );
  }

  async function saveQuiz(e) {
    e.preventDefault();
    setErr('');
    setMsg('');
    const validQs = manualQuestions.filter((q) => q.question.trim() && q.options.some((o) => o.trim()));
    if (!title.trim() || !validQs.length) {
      setErr('ርዕስ እና ቢያንስ አንድ የተሟላ ጥያቄ ያስገቡ።');
      return;
    }
    setSaving(true);
    const { data: quiz, error: qErr } = await supabase
      .from('quizzes')
      .insert({
        title: title.trim(),
        description: description.trim() || null,
        post_id: postId || null,
        published: true,
        created_by: userId,
      })
      .select('id')
      .single();

    if (qErr || !quiz) {
      setErr('ፈተናውን መፍጠር አልተቻለም።');
      setSaving(false);
      return;
    }

    const rows = validQs.map((q, idx) => ({
      quiz_id: quiz.id,
      question: q.question.trim(),
      options: q.options.map((o) => o.trim()).filter(Boolean),
      correct_index: q.correct_index,
      explanation: q.explanation.trim() || null,
      sort_order: idx,
    }));

    const { error: iErr } = await supabase.from('quiz_questions').insert(rows);
    if (iErr) {
      setErr('ጥያቄዎቹን ማስቀመጥ አልተቻለም።');
    } else {
      setMsg('ፈተናው በተሳካ ሁኔታ ተለቋል!');
      setTitle('');
      setDescription('');
      setPostId('');
      setJsonText('');
      setManualQuestions([{ question: '', options: ['', '', '', ''], correct_index: 0, explanation: '' }]);
      loadAll();
    }
    setSaving(false);
  }

  async function togglePublish(qz) {
    await supabase.from('quizzes').update({ published: !qz.published }).eq('id', qz.id);
    loadAll();
  }

  async function deleteQuiz(id) {
    if (!confirm('ይህን ፈተና መሰረዝ ይፈልጋሉ?')) return;
    await supabase.from('quizzes').delete().eq('id', id);
    loadAll();
  }

  if (loading) return <main className="p-6 text-center text-gray-500">በመጫን ላይ...</main>;

  return (
    <main className="max-w-xl mx-auto p-4 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-amber-900">ፈተና ማዘጋጃ (Admin)</h1>
        <div className="flex gap-3">
          <Link href="/quizzes" className="text-sm text-amber-800 underline">ፈተናዎች</Link>
          <Link href="/" className="text-sm text-amber-800 underline">← ዋና ገጽ</Link>
        </div>
      </div>

      <section className="bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-amber-900">🤖 ከ AI ጥያቄ በፍጥነት ማስገቢያ</h2>
          <button
            type="button"
            onClick={() => { navigator.clipboard.writeText(AI_PROMPT); setMsg('AI Prompt ተቀድቷል!'); }}
            className="text-xs bg-amber-800 text-white px-2.5 py-1 rounded-lg"
          >
            Prompt ቅዳ
          </button>
        </div>
        <textarea
          rows={3}
          value={jsonText}
          onChange={(e) => setJsonText(e.target.value)}
          placeholder="ከ Gemini/ChatGPT የመጣውን JSON [...] እዚህ ገልብጠው ያስገቡ..."
          className="w-full border border-amber-300 rounded-lg p-2 text-xs bg-white"
        />
        <button
          type="button"
          onClick={importFromJson}
          className="bg-amber-700 text-white text-xs px-3 py-1.5 rounded-lg"
        >
          ጥያቄዎችን ከ JSON አምጣ
        </button>
      </section>

      <form onSubmit={saveQuiz} className="bg-white rounded-xl p-4 shadow-sm border border-gray-100 space-y-4">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="የፈተናው ርዕስ (ለምሳሌ፦ የእሁድ ትምህርት ፈተና)"
          className="w-full border rounded-lg px-3 py-2 text-sm"
        />
        <input
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="አጭር መግለጫ (አማራጭ)"
          className="w-full border rounded-lg px-3 py-2 text-sm"
        />
        <select value={postId} onChange={(e) => setPostId(e.target.value)} className="w-full border rounded-lg px-3 py-2 text-sm">
          <option value="">ከትምህርት ፖስት ጋር አያይዝ (አማራጭ)</option>
          {posts.map((p) => (
            <option key={p.id} value={p.id}>{p.title}</option>
          ))}
        </select>

        <div className="space-y-4">
          {manualQuestions.map((q, qi) => (
            <div key={qi} className="border border-gray-200 rounded-lg p-3 space-y-2 bg-gray-50">
              <input
                value={q.question}
                onChange={(e) => updateQ(qi, 'question', e.target.value)}
                placeholder={`ጥያቄ ${qi + 1}`}
                className="w-full border rounded px-2.5 py-1.5 text-sm bg-white"
              />
              <div className="grid grid-cols-1 gap-1.5">
                {q.options.map((opt, oi) => (
                  <div key={oi} className="flex items-center gap-2">
                    <input
                      type="radio"
                      name={`correct-${qi}`}
                      checked={q.correct_index === oi}
                      onChange={() => updateQ(qi, 'correct_index', oi)}
                    />
                    <input
                      value={opt}
                      onChange={(e) => updateOpt(qi, oi, e.target.value)}
                      placeholder={`ምርጫ ${oi + 1}`}
                      className="flex-1 border rounded px-2.5 py-1 text-xs bg-white"
                    />
                  </div>
                ))}
              </div>
              <input
                value={q.explanation}
                onChange={(e) => updateQ(qi, 'explanation', e.target.value)}
                placeholder="ማብራሪያ (አማራጭ)"
                className="w-full border rounded px-2.5 py-1 text-xs bg-white"
              />
            </div>
          ))}
        </div>

        <button type="button" onClick={addEmptyQuestion} className="text-xs text-amber-800 underline">
          + ሌላ ጥያቄ ጨምር
        </button>

        {err && <p className="text-red-600 text-xs">{err}</p>}
        {msg && <p className="text-green-700 text-xs">{msg}</p>}

        <button
          type="submit"
          disabled={saving}
          className="w-full bg-amber-800 text-white rounded-xl py-2.5 font-semibold text-sm disabled:opacity-50"
        >
          {saving ? 'በማስቀመጥ ላይ...' : 'ፈተናውን ልቀቅ'}
        </button>
      </form>

      <section className="space-y-2">
        <h2 className="text-sm font-bold text-gray-700">የተፈጠሩ ፈተናዎች</h2>
        {quizzes.map((qz) => (
          <div key={qz.id} className="bg-white rounded-xl p-3 border border-gray-100 flex items-center justify-between text-sm">
            <span className="font-medium text-gray-800">{qz.title}</span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => togglePublish(qz)}
                className={`px-2 py-1 rounded text-xs ${qz.published ? 'bg-green-100 text-green-800' : 'bg-gray-200 text-gray-700'}`}
              >
                {qz.published ? 'ታትሟል' : 'ተደብቋል'}
              </button>
              <button onClick={() => deleteQuiz(qz.id)} className="text-red-600 text-xs">
                አጥፋ
              </button>
            </div>
          </div>
        ))}
      </section>
    </main>
  );
}
