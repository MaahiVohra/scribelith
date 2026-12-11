type NotesPageProps = {
  persisted: boolean | null;
};

export function NotesPage({ persisted }: NotesPageProps) {
  const storageText =
    persisted === null
      ? 'Checking storage…'
      : persisted
        ? 'Storage is persistent.'
        : 'Storage may be cleared by the browser.';

  return (
    <main className="mx-auto max-w-2xl p-6">
      <h1 className="text-2xl font-semibold">Scribelith</h1>
      <p className="mt-2 text-muted">{storageText}</p>
    </main>
  );
}
