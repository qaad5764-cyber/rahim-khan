import React, { useEffect, useState } from 'react';
import { Check, Copy, Database, Download, FolderTree, Terminal } from 'lucide-react';
import {
  FREE_TIER_LIMITS,
  PART_1_FILES,
  PART_1_FOLDER_TREE,
  PART_1_INSTALL_STEPS,
} from '../data/flutterPart1';
import { api } from '../lib/api';

export function FlutterGuideView() {
  const [selectedFileId, setSelectedFileId] = useState(PART_1_FILES[0].id);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [mysqlSql, setMysqlSql] = useState<string>('');

  const [liveSql, setLiveSql] = useState<string>('');
  const [liveCounts, setLiveCounts] = useState<Record<string, number> | null>(null);
  const [exportingLive, setExportingLive] = useState(false);

  useEffect(() => {
    api
      .getSqlSchema()
      .then((res) => setMysqlSql(res.sql))
      .catch(() => {});
  }, []);

  const activeFile = PART_1_FILES.find((f) => f.id === selectedFileId) || PART_1_FILES[0];

  function copyText(id: string, text: string) {
    navigator.clipboard?.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
  }

  function downloadSqlFile(filename: string, content: string) {
    if (!content) return;
    const blob = new Blob([content], { type: 'application/sql' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleExportLiveSql() {
    setExportingLive(true);
    try {
      const res = await api.exportSqlWithData();
      setLiveSql(res.sql);
      setLiveCounts(res.counts);
      downloadSqlFile(res.filename, res.sql);
    } finally {
      setExportingLive(false);
    }
  }

  const displayedSql = liveSql || mysqlSql;

  return (
    <div className="space-y-6">
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-3">
        <p className="text-xs font-semibold text-teal-700 dark:text-teal-400">
          Part 1 · Beginner-Friendly Roman Urdu Guide · MySQL Workbench &amp; Flutter
        </p>
        <h2 className="font-display text-2xl font-bold text-balance">
          RAHIM ULLAH KHAN — MySQL Workbench Database &amp; Flutter Code
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-3xl">
          Assalam-o-Alaikum! Is live app mein aapka saara data (users, posts, stories, short videos, WhatsApp voice notes, chats, aur calls) server par automatically save ho raha hai. Niche diye gaye buttons se aap poora <strong>MySQL Workbench (.sql)</strong> database + live data 1 click mein download karke apne PC ke MySQL Workbench mein run kar sakte hain.
        </p>
      </section>

      {/* MySQL Workbench Database & Live SQL Export */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Database className="w-4 h-4 text-teal-700 dark:text-teal-400" />
              <h3 className="font-display text-base font-bold">
                MySQL Workbench Database (database/rahim_ullah_khan_mysql.sql)
              </h3>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
              <strong>Imandari ki baat (Honest Note):</strong> Cloud preview (`ais-dev`) aapke ghar ke PC ke local MySQL Workbench (`localhost:3306`) se seedha connect nahi ho sakta jab tak aap backend ko apne PC par na chalayein. Is liye live web app server disk par save karti hai, aur yahan se aap <strong>16 tables + saara live data</strong> MySQL Workbench format (`.sql`) mein download karke apne SQL Server / MySQL Workbench mein import kar sakte hain.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportLiveSql}
              disabled={exportingLive}
              className="min-h-[40px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{exportingLive ? 'Exporting SQL...' : 'Download Live Data + Schema (.sql)'}</span>
            </button>
            <button
              type="button"
              onClick={() => downloadSqlFile('rahim_ullah_khan_mysql.sql', mysqlSql)}
              disabled={!mysqlSql}
              className="min-h-[40px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Empty Schema (.sql)</span>
            </button>
            <button
              type="button"
              onClick={() => copyText('mysql', displayedSql)}
              disabled={!displayedSql}
              className="min-h-[40px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold flex items-center gap-1.5"
            >
              {copiedId === 'mysql' ? <Check className="w-3.5 h-3.5 text-teal-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedId === 'mysql' ? 'SQL Copied' : 'Copy SQL'}</span>
            </button>
          </div>
        </div>

        {liveCounts && (
          <div className="p-3 rounded-xl bg-teal-50 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-900 text-xs text-teal-900 dark:text-teal-200 tabular-nums">
            Live SQL Ready: {liveCounts.users} users · {liveCounts.posts} posts · {liveCounts.shorts} shorts · {liveCounts.stories} stories · {liveCounts.messages} messages · {liveCounts.calls} calls
          </div>
        )}

        <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
          <p className="font-semibold text-slate-900 dark:text-white">
            MySQL Workbench mein chalane ka asaan tarika (Roman Urdu):
          </p>
          <p>1. Upar <strong>Download Live Data + Schema (.sql)</strong> button par click karein.</p>
          <p>2. Apne computer par <strong>MySQL Workbench</strong> kholein aur apna Local MySQL connection open karein.</p>
          <p>3. Menu mein <strong>File → Open SQL Script...</strong> par click karke downloaded `.sql` file select karein.</p>
          <p>4. Upar <strong>⚡ Lightning Bolt (Execute)</strong> icon dabayein, phir left sidebar par <strong>Refresh</strong> karein — <code>rahim_ullah_khan</code> database ke saare 16 tables aur live data ready honge!</p>
        </div>

        <pre className="bg-slate-950 text-slate-100 rounded-xl p-4 font-mono text-xs overflow-x-auto max-h-[340px] leading-relaxed">
          {displayedSql || '-- Loading MySQL Workbench schema...'}
        </pre>
      </section>

      {/* Honest Free-Tier Limits */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
        <h3 className="font-display text-base font-bold">
          Zero-Budget / Free-Tier Service Limits (Honest Breakdown)
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                <th className="py-2.5 pr-4">Service</th>
                <th className="py-2.5 pr-4">Free Limit</th>
                <th className="py-2.5">Important Note (Roman Urdu)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {FREE_TIER_LIMITS.map((row) => (
                <tr key={row.service}>
                  <td className="py-3 pr-4 font-semibold whitespace-nowrap">{row.service}</td>
                  <td className="py-3 pr-4 text-xs text-slate-700 dark:text-slate-300">
                    {row.freeLimit}
                  </td>
                  <td className="py-3 text-xs text-slate-500 dark:text-slate-400">{row.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Step-by-Step Software Installation */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
        <div className="flex items-center gap-2">
          <Terminal className="w-4 h-4 text-teal-700 dark:text-teal-400" />
          <h3 className="font-display text-base font-bold">
            Software Installation & Setup Commands
          </h3>
        </div>
        <div className="space-y-4">
          {PART_1_INSTALL_STEPS.map((step) => (
            <div
              key={step.stepNumber}
              className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3"
            >
              <div>
                <p className="text-xs font-semibold text-teal-700 dark:text-teal-400">
                  {step.stepNumber}
                </p>
                <h4 className="font-display text-sm font-bold mt-0.5">{step.title}</h4>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                  {step.romanUrduGuide}
                </p>
              </div>
              <div className="bg-slate-950 text-slate-100 rounded-xl p-3 font-mono text-xs flex items-start justify-between gap-3 overflow-x-auto">
                <pre className="leading-relaxed">{step.commands.join('\n')}</pre>
                <button
                  type="button"
                  onClick={() => copyText(step.stepNumber, step.commands.join('\n'))}
                  className="shrink-0 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs flex items-center gap-1"
                >
                  {copiedId === step.stepNumber ? (
                    <Check className="w-3.5 h-3.5 text-teal-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedId === step.stepNumber ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Folder Tree */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FolderTree className="w-4 h-4 text-teal-700 dark:text-teal-400" />
            <h3 className="font-display text-base font-bold">Scalable Flutter Folder Structure</h3>
          </div>
          <button
            type="button"
            onClick={() => copyText('tree', PART_1_FOLDER_TREE)}
            className="min-h-[36px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5"
          >
            {copiedId === 'tree' ? <Check className="w-3.5 h-3.5 text-teal-600" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedId === 'tree' ? 'Copied' : 'Copy Tree'}</span>
          </button>
        </div>
        <pre className="bg-slate-950 text-slate-100 rounded-xl p-4 font-mono text-xs overflow-x-auto leading-relaxed">
          {PART_1_FOLDER_TREE}
        </pre>
      </section>

      {/* Complete Part 1 Source Files */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        <aside className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 p-4 space-y-2">
          <h3 className="font-display text-sm font-bold px-2 pb-1">Part 1 Source Files</h3>
          {PART_1_FILES.map((file) => {
            const active = file.id === activeFile.id;
            return (
              <button
                key={file.id}
                type="button"
                onClick={() => setSelectedFileId(file.id)}
                className={`w-full text-left px-3 py-2.5 rounded-xl transition-colors ${
                  active
                    ? 'bg-teal-50 dark:bg-teal-950/40 text-teal-900 dark:text-teal-200'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                }`}
              >
                <p className="font-mono text-xs font-semibold truncate">{file.path}</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                  {file.title}
                </p>
              </button>
            );
          })}
        </aside>

        <div className="lg:col-span-8 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-mono text-xs font-bold text-teal-700 dark:text-teal-400">
                {activeFile.path}
              </p>
              <h4 className="font-display text-base font-bold mt-0.5">{activeFile.title}</h4>
            </div>
            <button
              type="button"
              onClick={() => copyText(activeFile.id, activeFile.code)}
              className="min-h-[38px] px-3.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold flex items-center gap-1.5"
            >
              {copiedId === activeFile.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedId === activeFile.id ? 'Code Copied' : 'Copy File Code'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-1">
              <p className="font-semibold text-slate-900 dark:text-white">
                Roman Urdu Explanation
              </p>
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                {activeFile.explanationRomanUrdu}
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-1">
              <p className="font-semibold text-slate-900 dark:text-white">
                Dependencies & Testing
              </p>
              <p className="text-slate-600 dark:text-slate-300">
                <strong>Deps:</strong> {activeFile.dependencies}
              </p>
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                <strong>Test:</strong> {activeFile.testingRomanUrdu}
              </p>
            </div>
          </div>

          <pre className="bg-slate-950 text-slate-100 rounded-xl p-4 font-mono text-xs overflow-x-auto max-h-[420px] leading-relaxed">
            {activeFile.code}
          </pre>
        </div>
      </section>
    </div>
  );
}
