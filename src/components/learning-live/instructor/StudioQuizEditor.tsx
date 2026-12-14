import { useState, type FormEvent } from 'react';
import { MAX_OPEN_ANSWER, MAX_QUIZ_QUESTIONS, studioQuizSchema, type StudioQuizSet } from '../../../shared/live-studio.contract';
import { StudioDialog } from './StudioDialog';
import { LiveIcon } from '../LiveIcon';
import './studio-quiz.css';

function newQuestion() {
  return { id: crypto.randomUUID(), question: '', open: false, options: ['', '', ''], correct: -1 };
}
type Draft = ReturnType<typeof newQuestion>;
type Props = { busy?: boolean; preview?: boolean; onClose: () => void; onSave: (quiz: StudioQuizSet) => Promise<boolean> };

function questionData({ id, question, open, options, correct }: Draft): StudioQuizSet['questions'][number] {
  return open ? { id, question, kind: 'open' } : { id, question, kind: 'choice', options, correct };
}

export function StudioQuizEditor({ busy, preview, onClose, onSave }: Props) {
  const [title, setTitle] = useState('');
  const [items, setItems] = useState(() => [newQuestion()]);
  const [index, select] = useState(0);
  const [error, setError] = useState('');
  const item = items[index];
  function update(patch: Partial<Draft>) {
    setError('');
    setItems(items.map((row, position) => position === index ? { ...row, ...patch } : row));
  }
  function removeOption(position: number) {
    const correct = item.correct === position ? -1 : item.correct - Number(position < item.correct);
    update({ options: item.options.filter((_, i) => i !== position), correct });
  }
  async function save(event: FormEvent) {
    event.preventDefault();
    const result = studioQuizSchema.safeParse({
      id: crypto.randomUUID(), title: title.trim() || items[0].question.trim().slice(0, 160),
      questions: items.map(questionData),
    });
    if (!result.success || !('questions' in result.data)) {
      const invalid = items.findIndex(row => {
        const options = row.options.map(value => value.trim());
        return !row.question.trim() || (!row.open && (options.includes('') || new Set(options).size !== options.length || row.correct < 0));
      });
      if (invalid >= 0) select(invalid);
      setError(invalid < 0 ? 'El quiz supera 30 KB. Acorta el contenido.' :
        'Escribe una pregunta y respuestas distintas. En elección única marca la correcta.');
      return;
    }
    if (await onSave(result.data)) onClose();
    else setError('No se pudo guardar el quiz. Revisa la conexión y vuelve a intentarlo.');
  }
  return <StudioDialog title="Crear quiz" icon="quiz" className="quiz-editor" onClose={onClose}>
    <form onSubmit={event => void save(event)}>
      <label>Título del quiz<input placeholder="Opcional · Se usará la primera pregunta" maxLength={160} value={title} onChange={event => setTitle(event.target.value)} /></label>
      <nav aria-label="Preguntas del quiz">
        {items.map((row, i) => <button key={row.id} type="button" title={row.question} aria-label={`Pregunta ${i + 1}`}
          aria-current={i === index ? 'step' : undefined} onClick={() => { select(i); setError(''); }}>{i + 1}</button>)}
        <button type="button" disabled={items.length >= MAX_QUIZ_QUESTIONS} onClick={() => {
          setItems([...items, newQuestion()]); select(items.length); setError('');
        }}><LiveIcon name="plus" />Añadir pregunta</button>
      </nav>
      <section key={item.id}>
        <div className="quiz-row"><strong>Pregunta {index + 1} de {items.length}</strong>
          {items.length > 1 && <button type="button" onClick={() => {
            setItems(items.filter(row => row !== item)); select(Math.min(index, items.length - 2)); setError('');
          }}>Quitar pregunta</button>}
        </div>
        <div className="quiz-row">{['Elección única', 'Abierta'].map((label, i) =>
          <button type="button" key={label} aria-pressed={item.open === Boolean(i)} onClick={() => update({ open: Boolean(i) })}>{label}</button>)}</div>
        <label>Tu pregunta<input maxLength={300} placeholder="¿Qué quieres preguntar al grupo?" value={item.question} onChange={event => update({ question: event.target.value })} /></label>
        {item.open ? <p>Texto libre de hasta {MAX_OPEN_ANSWER} caracteres. Sin calificación automática.</p> :
          <fieldset><legend>Marca la respuesta correcta</legend>
            {item.options.map((option, i) => <div key={i} className="studio-quiz-option">
              <input type="radio" name="correct" checked={item.correct === i} aria-label={`Respuesta correcta ${i + 1}`} onChange={() => update({ correct: i })} />
              <input aria-label={`Opción ${i + 1}`} maxLength={120} placeholder={`Opción ${String.fromCharCode(65 + i)}`} value={option}
                onChange={event => update({ options: item.options.map((value, at) => at === i ? event.target.value : value) })} />
              {item.options.length > 2 && <button type="button" aria-label={`Quitar opción ${i + 1}`} onClick={() => removeOption(i)}><LiveIcon name="close" /></button>}
            </div>)}
            {item.options.length < 6 && <button type="button" onClick={() => update({ options: [...item.options, ''] })}>+ Añadir opción</button>}
          </fieldset>}
      </section>
      {error && <p role="alert">{error}</p>}
      <p>{preview ? 'Solo se prepara en esta vista.' : 'El grupo podrá responder cuando publiques el quiz.'}</p>
      <button type="submit" disabled={busy} className="studio-primary-button">{preview ? 'Preparar quiz' : 'Guardar en Academy'}</button>
    </form>
  </StudioDialog>;
}
