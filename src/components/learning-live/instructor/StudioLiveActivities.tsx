import { useRef, useState, type FormEvent } from 'react';
import { LiveIcon } from '../LiveIcon';
import { StudioDialog } from './StudioDialog';
import { StudioNumberField } from './StudioNumberField';
import { StudioClock } from './StudioClock';
import { StudioClockStatus } from './StudioLiveClock';
import { StudioToolSection } from './StudioToolSection';
import { StudioConductionPanel } from './StudioConductionPanel';
import SelectDropdown from '../../ui/SelectDropdown';
import { useStudioRuntime } from './StudioRuntimeContext';
import { studioQuizSchema } from '../../../shared/live-studio.contract';
import { studioFileMime } from '../../../services/live-studio-service';
import { formatBytes } from '../format';
import './studio-toolbox.css';

export function StudioLiveActivities({onOpenRooms}:{onOpenRooms?:()=>void}) {
  const runtime = useStudioRuntime()!;
  const { state } = runtime.snapshot;
  const [dialog, setDialog] = useState<'rooms' | 'quiz' | 'practice' | null>(null);
  const [mode, setMode] = useState<'size' | 'count'>('size');
  const [value, setValue] = useState(4);
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState(['', '', '']);
  const [correct, setCorrect] = useState(0);
  const [title, setTitle] = useState('');
  const [instructions, setInstructions] = useState('');
  const [notice, setNotice] = useState('');
  const [uploading, setUploading] = useState(false);
  // La preparación llega de Architect/Academy al crear la sesión; aquí solo se suben materiales y quizzes.
  const [kind, setKind] = useState<'file' | 'reading' | 'quiz'>('file');
  const file = useRef<HTMLInputElement>(null);
  const participants = state.members.filter((member) => !member.instructor).length;
  function choose(next: typeof kind) {
    setKind(next);
    if (!file.current) return;
    file.current.accept = next === 'quiz' ? '.json' : '.pdf,.docx,.pptx,.txt,.md,.epub';
    file.current.multiple = next === 'file' || next === 'reading';
    file.current.click();
  }
  async function selected(files: File[]) {
    if (uploading || !files.length) return;
    setUploading(true); setNotice('');
    try {
      if (kind === 'quiz') {
        if (files.length !== 1 || files[0].size > 32768) throw new Error('Elige un archivo JSON de hasta 32 KB.');
        const parsed = studioQuizSchema.safeParse(JSON.parse(await files[0].text()));
        if (!parsed.success) throw new Error('El JSON no cumple el contrato de importación. Consulta la guía del estudio.');
        if (await runtime.send({ type: 'quiz', quiz: parsed.data })) setNotice('Quiz guardado en Learning.');
        return;
      }
      if (files.length + state.materials.length > 20) throw new Error('Puedes guardar hasta 20 materiales por sesión.');
      for (const item of files) {
        const path = await runtime.upload(item);
        const success = await runtime.send({ type: 'material', material: { id: crypto.randomUUID(), name: item.name, kind, asset_path: path, mime: studioFileMime(item), bytes: item.size } });
        if (!success) return;
      }
      setNotice('Material guardado y disponible para tu grupo.');
    } catch (error) { setNotice(error instanceof Error ? error.message : 'No se pudo subir el material.'); }
    finally { setUploading(false); if (file.current) file.current.value = ''; }
  }
  async function create(event: FormEvent) {
    event.preventDefault();
    let success = false;
    if (dialog === 'rooms') success = await runtime.send({ type: 'rooms', mode, value });
    if (dialog === 'practice') success = await runtime.send({ type: 'practice', practice: { id: crypto.randomUUID(), title: title.trim(), instructions: instructions.trim() } });
    if (dialog === 'quiz') {
      const quiz = studioQuizSchema.safeParse({ id: crypto.randomUUID(), question: question.trim(), options: options.map((option) => option.trim()), correct });
      if (!quiz.success) { setNotice('Escribe una pregunta y opciones distintas; selecciona la respuesta correcta.'); return; }
      success = await runtime.send({ type: 'quiz', quiz: quiz.data });
    }
    if (success) { setDialog(null); setNotice('Cambios guardados en Learning.'); }
  }
  const liveQuiz = state.quizzes.some((quiz) => quiz.id === state.active_quiz_id);
  return <aside className="studio-panel studio-activities" aria-label="Actividades y recursos"><header className="studio-panel-heading"><h2><LiveIcon name="grid" />Tu caja de herramientas</h2></header><div className="studio-activities-content">
    <StudioConductionPanel />
    <StudioToolSection id="activities" title="Actividades" icon="users" defaultOpen meta={`${participants} ${participants === 1 ? 'conectado' : 'conectados'}`}>
      <button className="studio-activity-card" disabled={runtime.busy} onClick={() => onOpenRooms ? onOpenRooms() : setDialog('rooms')}><span className="studio-tool-icon"><LiveIcon name="users" /></span><span><strong>Salas de práctica</strong><small>Prepara actividades y acompaña a tus equipos.</small></span><LiveIcon name="plus" /></button>
      {state.rooms.length > 0 && <section className="studio-prepared-activity"><div><strong>{state.rooms.length} salas académicas</strong><button className="studio-icon-button" aria-label="Cerrar salas" disabled={runtime.busy} onClick={() => onOpenRooms ? onOpenRooms() : void runtime.send({ type: 'close_rooms' })}><LiveIcon name="close" /></button></div><div className="studio-room-grid">{state.rooms.map((room) => <span key={room.id} title={room.name}>{room.name}<small>{room.user_ids.length} participantes</small></span>)}</div><small>Chat de equipo y actividades. El estado de audio y video se muestra en el panel de salas.</small></section>}
      <button className="studio-activity-card" onClick={() => setDialog('practice')}><span className="studio-tool-icon"><LiveIcon name="file" /></span><span><strong>Crear práctica</strong><small>Instrucciones y entregas del grupo.</small></span><LiveIcon name="plus" /></button>
      {state.practices.map((practice) => { const submissions = state.submissions.filter((submission) => submission.practice_id === practice.id); return <section className="studio-prepared-activity studio-practice-card" key={practice.id}>
        <header><span className="studio-toolbox-icon"><LiveIcon name="file" /></span><strong title={practice.title}>{practice.title}</strong><span className="studio-toolbox-chip">{submissions.length} {submissions.length === 1 ? 'entrega' : 'entregas'}</span></header>
        <p>{practice.instructions}</p>
        {submissions.length > 0 && <details><summary>Ver entregas</summary>{submissions.map((submission) => <p key={submission.user_id}><strong>{state.members.find((member) => member.user_id === submission.user_id)?.name || 'Participante'}</strong> · {submission.content}</p>)}</details>}
      </section>; })}
    </StudioToolSection>
    <StudioToolSection id="clock" title="Reloj" icon="clock" meta={<StudioClockStatus />} tone={state.clock?.running ? 'accent' : 'muted'}>
      <StudioClock />
    </StudioToolSection>
    <input ref={file} className="studio-sr-only" aria-label="Subir contenido de la sesión" type="file" accept={kind === 'quiz' ? '.json' : '.pdf,.docx,.pptx,.txt,.md,.epub'} multiple={kind === 'file' || kind === 'reading'} onChange={(event) => void selected(Array.from(event.target.files ?? []))} />
    <StudioToolSection id="quizzes" title="Quizzes" icon="quiz" meta={liveQuiz ? 'En curso' : state.quizzes.length} tone={liveQuiz ? 'accent' : 'muted'}>
      <div className="studio-toolbox-actions"><button onClick={() => setDialog('quiz')}><LiveIcon name="plus" />Crear quiz</button><button disabled={uploading} onClick={() => choose('quiz')}><LiveIcon name="quiz" />Importar JSON</button></div>
      {state.quizzes.length > 0 ? <ul className="studio-toolbox-list">{state.quizzes.map((quiz) => { const live = state.active_quiz_id === quiz.id; const answers = state.answers.filter((answer) => answer.quiz_id === quiz.id).length; return <li key={quiz.id} className={`studio-toolbox-item${live ? ' is-live' : ''}`}>
        <span className="studio-toolbox-icon"><LiveIcon name="quiz" /></span>
        <div><strong title={quiz.question}>{quiz.question}</strong><small><span className="studio-toolbox-chip">{live ? 'En curso' : 'Borrador'}</span>{quiz.options.length} opciones · {answers} {answers === 1 ? 'respuesta' : 'respuestas'}</small></div>
        <button className={live ? 'studio-toolbox-secondary' : 'studio-toolbox-primary'} disabled={runtime.busy} onClick={() => void runtime.send({ type: 'publish_quiz', quiz_id: live ? null : quiz.id })}>{live ? 'Cerrar' : 'Publicar'}</button>
      </li>; })}</ul> : <p className="studio-toolbox-empty">Crea una pregunta o importa un quiz en JSON. No se publica hasta que lo indiques.</p>}
    </StudioToolSection>
    <StudioToolSection id="material" title="Material" icon="book" label="Material de la sesión" meta={state.materials.length}>
      <div className="studio-toolbox-actions"><button disabled={uploading} onClick={() => choose('file')}><LiveIcon name="file" />Archivo</button><button disabled={uploading} onClick={() => choose('reading')}><LiveIcon name="book" />Lectura</button></div>
      {state.materials.length > 0 ? <ul className="studio-toolbox-list">{state.materials.map((material) => { const url = runtime.snapshot.asset_urls[material.asset_path]; return <li key={material.id} className="studio-toolbox-item">
        <span className="studio-toolbox-icon"><LiveIcon name={material.kind === 'reading' ? 'book' : 'file'} /></span>
        <div>{url ? <a href={url} target="_blank" rel="noopener noreferrer" title={material.name}>{material.name}</a> : <strong title={material.name}>{material.name}</strong>}<small><span className="studio-toolbox-chip">{material.kind === 'reading' ? 'Lectura' : 'Archivo'}</span>{formatBytes(material.bytes)}</small></div>
        <button className="studio-icon-button" disabled={runtime.busy} aria-label={`Retirar ${material.name}`} onClick={() => void runtime.send({ type: 'remove_material', material_id: material.id })}><LiveIcon name="close" /></button>
      </li>; })}</ul> : <p className="studio-toolbox-empty">Sube archivos o lecturas para compartirlos con tu grupo.</p>}
    </StudioToolSection>
    <p role="status" className="studio-toolbox-status">{uploading ? 'Subiendo contenido…' : notice}</p>
  </div>
    {dialog && <StudioDialog title={dialog === 'rooms' ? 'Preparar salas de práctica' : dialog === 'quiz' ? 'Crear quiz' : 'Crear práctica'} onClose={() => setDialog(null)}><form onSubmit={(event) => void create(event)}>
      {dialog === 'rooms' ? <><p>{participants} participantes conectados. La asignación será académica; Zoom administra el audio y video de sus salas.</p><label>Distribuir por<SelectDropdown aria-label="Distribuir por" value={mode} onChange={(next) => setMode(next as typeof mode)} options={[{ value: 'size', label: 'Participantes por sala' }, { value: 'count', label: 'Número de salas' }]} /></label><StudioNumberField label={mode === 'size' ? 'Personas por sala' : 'Número de salas'} value={value} onChange={setValue} min={1} max={50} /></> : dialog === 'practice' ? <><label>Título<input required maxLength={160} value={title} onChange={(event) => setTitle(event.target.value)} /></label><label>Instrucciones<textarea required maxLength={2000} value={instructions} onChange={(event) => setInstructions(event.target.value)} /></label></> : <><label>Pregunta<input required maxLength={300} value={question} onChange={(event) => setQuestion(event.target.value)} /></label><fieldset><legend>Selecciona la respuesta correcta</legend>{options.map((option, index) => <label key={index} className="studio-quiz-option"><input type="radio" name="correct" checked={correct === index} onChange={() => setCorrect(index)} aria-label={`Correcta ${index + 1}`} /><input aria-label={`Opción ${index + 1}`} required maxLength={120} value={option} onChange={(event) => setOptions((previous) => previous.map((item, position) => position === index ? event.target.value : item))} /></label>)}</fieldset></>}
      <button type="submit" className="studio-primary-button" disabled={runtime.busy || dialog === 'rooms' && !participants}>Guardar en Learning</button><p role="status">{notice}</p>
    </form></StudioDialog>}
  </aside>;
}
