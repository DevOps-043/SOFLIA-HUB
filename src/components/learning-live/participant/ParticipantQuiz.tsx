import { useState } from 'react';
import { MAX_OPEN_ANSWER, quizQuestions, type VisibleQuiz } from '../../../shared/live-studio.contract';
import { useStudioRuntime } from '../instructor/StudioRuntimeContext';
import { LiveIcon } from '../LiveIcon';

export function ParticipantQuiz({ quiz }: { quiz: VisibleQuiz }) {
  const runtime = useStudioRuntime()!;
  const { state, user_id } = runtime.snapshot;
  const questions = quizQuestions(quiz);
  const answers = new Map(state.answers.filter(row => row.quiz_id === quiz.id && row.user_id === user_id)
    .map(row => [row.question_id ?? quiz.id, row.answer]));
  return <div className="participant-quiz">
    <p className="participant-quiz-status" role="status">{answers.size === questions.length
      ? 'Quiz completado. Tus respuestas quedaron guardadas.'
      : `${answers.size} de ${questions.length} respondidas · Cada respuesta se guarda al enviarla.`}</p>
    {questions.map((item, index) => <Question key={item.id} item={item} position={index + 1}
      saved={answers.get(item.id)} busy={runtime.busy} multiple={'questions' in quiz}
      send={answer => runtime.send({ type: 'answer_quiz', quiz_id: quiz.id, answer,
        ...('questions' in quiz ? { question_id: item.id } : {}) })} />)}
  </div>;
}

function Question({ item, position, saved, busy, multiple, send }: {
  item: ReturnType<typeof quizQuestions>[number]; position: number; saved?: string | number;
  busy: boolean; multiple: boolean; send: (value: string | number) => Promise<boolean>;
}) {
  const [draft, setDraft] = useState('');
  const [failed, setFailed] = useState(false);
  const locked = saved !== undefined;
  async function submit(answer: string | number) {
    setFailed(!await send(answer));
  }
  return <section className="quiz-question">
    {multiple && <h4>{position}. {item.question}</h4>}
    {item.kind === 'open' ? <form className="participant-practice-form" onSubmit={event => {
      event.preventDefault(); void submit(draft.trim());
    }}>
      <label>Respuesta abierta<textarea aria-label={item.question} rows={3} maxLength={MAX_OPEN_ANSWER} readOnly={locked}
        value={saved ?? draft} onChange={event => setDraft(event.target.value)} /></label>
      {!locked && <div className="participant-form-footer"><small>{draft.length}/{MAX_OPEN_ANSWER}</small>
        <button type="submit" className="participant-primary" disabled={!draft.trim() || busy}>Enviar respuesta</button></div>}
    </form> : <div className="participant-quiz-options">{item.options.map((option, index) =>
      <button key={index} aria-pressed={saved === index} disabled={busy || locked} onClick={() => void submit(index)}>
        <span>{String.fromCharCode(65 + index)}</span>{option}{saved === index && <LiveIcon name="check" />}
      </button>)}</div>}
    {locked && <p className="participant-quiz-status"><LiveIcon name="check" />Respuesta guardada</p>}
    {failed && !locked && <p role="alert">No se guardó tu respuesta. Vuelve a intentarlo.</p>}
  </section>;
}
