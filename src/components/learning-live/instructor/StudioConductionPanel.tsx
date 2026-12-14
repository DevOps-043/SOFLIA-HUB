import { useStudioRuntime } from './StudioRuntimeContext';
import { LiveIcon } from '../LiveIcon';
import { StudioPreparationDocument } from './StudioPreparationDocument';
import { StudioToolSection } from './StudioToolSection';
import './studio-preparation.css';
import { PreparationDeliveryNotice } from '../PreparationDeliveryNotice';
import { useTeleprompterLauncher } from './useTeleprompterLauncher';

/**
 * Conducción y documentos del instructor. Las notas se muestran fuera de las escenas que
 * componen la salida audiovisual. El acuse de preparación no se resume aquí; solo se avisa
 * cuando falta o no se pudo comprobar.
 */
export function StudioConductionPanel() {
  const runtime = useStudioRuntime();
  const snapshot = runtime?.snapshot;
  const preparation = snapshot?.state.engine_preparation;
  const teleprompter = useTeleprompterLauncher();
  if (!runtime || !snapshot?.can_manage) return null;
  const notice = <PreparationDeliveryNotice delivery={snapshot.preparation_delivery} refresh={() => void runtime.refresh()} />;
  if (!preparation) return notice;

  const scenes = new Map(snapshot.state.scenes.map(scene => [scene.id, scene]));
  const published = new Set(snapshot.published_documents?.map(item => item.id));
  const documents = preparation.documents ?? [];
  const shared = documents.filter(document => published.has(document.id)).length;
  const available = documents.filter(document => document.applicable).length;
  return <section aria-label="Preparación del instructor" className="studio-preparation">
    {notice}
    <StudioToolSection id="conduction" title="Conducción" icon="book" defaultOpen
      meta={teleprompter.open ? 'Teleprompter abierto' : undefined} tone="accent">
      {teleprompter.available && <div className="studio-teleprompter-launch">
        <button type="button" aria-pressed={teleprompter.open} onClick={() => void teleprompter.toggle()}>
          <LiveIcon name="book" />{teleprompter.open ? 'Cerrar teleprompter' : 'Abrir teleprompter'}
        </button>
        <span>{teleprompter.open ? 'Abierto sobre tus aplicaciones · oculto al compartir pantalla' : 'Ventana flotante con tu guion, invisible para el grupo'}</span>
        {teleprompter.error && <p role="alert">{teleprompter.error}</p>}
      </div>}
      <details className="studio-preparation-outline">
        <summary><span><LiveIcon name="calendar" />Plan de sesión · {preparation.minutes} min</span><LiveIcon name="chevron" className="studio-preparation-chevron" /></summary>
        <ol>
        {preparation.blocks.map(block => <li key={block.id}>
          <details>
            <summary>{block.purpose} · {block.minutes} min</summary>
            <p>{block.explanation}</p>
            <p>{block.activity}</p>
            <ul>{block.criteria.map((criterion, index) => <li key={index}>{criterion}</li>)}</ul>
          </details>
        </li>)}
        </ol>
      </details>
      {preparation.speaker_notes.length > 0 && <details className="studio-preparation-outline">
        <summary><span><LiveIcon name="lock" />Notas privadas del ponente</span><LiveIcon name="chevron" className="studio-preparation-chevron" /></summary>
        <div className="studio-preparation-notes">
        <p className="studio-preparation-hint">Disponibles solo para instructores autorizados.</p>
        {preparation.speaker_notes.map(note => <article key={note.scene_id}>
          <h4>{scenes.get(note.scene_id)?.title || 'Lámina de la preparación'}</h4>
          <p>{note.content}</p>
        </article>)}
        </div>
      </details>}
    </StudioToolSection>
    {preparation.documents && <StudioToolSection id="documents" title="Documentos" icon="file" label="Documentos de la sesión" defaultOpen
      meta={shared ? `${shared} ${shared === 1 ? 'compartido' : 'compartidos'}` : `${available} ${available === 1 ? 'disponible' : 'disponibles'}`} tone={shared ? 'accent' : 'muted'}>
      <div className="studio-document-list">
        {documents.map(document => <StudioPreparationDocument key={document.id} document={document}
          published={published.has(document.id)} busy={runtime.busy}
          onPublish={() => void runtime.send({ type: 'publish_document', document_id: document.id, published: !published.has(document.id) })} />)}
      </div>
      {documents.length === 0 && <p className="studio-toolbox-empty">Esta preparación no incluye documentos.</p>}
    </StudioToolSection>}
  </section>;
}
