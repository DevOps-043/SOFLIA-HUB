import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { PreparationDeliveryNotice } from '../../components/learning-live/PreparationDeliveryNotice';
import { StudioConductionPanel } from '../../components/learning-live/instructor/StudioConductionPanel';
import { StudioRuntimeContext, type StudioRuntime } from '../../components/learning-live/instructor/StudioRuntimeContext';
import { emptyStudioState } from '../../shared/live-studio-domain';
afterEach(cleanup);
const receipt={status:'ready' as const,source_revision:1,preparation_revision:7,prepared_at:'2026-12-11T20:00:00.000Z'};
it('no resume el acuse disponible en la caja de herramientas',()=>{
  const view=render(<PreparationDeliveryNotice delivery={receipt} refresh={vi.fn()}/>);
  expect(view.container).toBeEmptyDOMElement();
  const state=emptyStudioState();state.engine_preparation={minutes:90,blocks:[{id:'b',purpose:'Aplicar',minutes:90,explanation:'',activity:'',criteria:[],practice_ids:[]}],speaker_notes:[]};
  const runtime={snapshot:{can_manage:true,state,preparation_delivery:receipt},refresh:vi.fn(),send:vi.fn()} as unknown as StudioRuntime;
  view.rerender(<StudioRuntimeContext.Provider value={runtime}><StudioConductionPanel/></StudioRuntimeContext.Provider>);
  expect(screen.getByRole('region',{name:'Preparación del instructor'})).toBeInTheDocument();
  expect(screen.queryByText(/Preparación automática disponible/)).not.toBeInTheDocument();
  expect(screen.queryByText(/Publicación 1/)).not.toBeInTheDocument();
  expect(screen.queryByText(/Carga confirmada/)).not.toBeInTheDocument();
});
it('una preparación ausente permite actualizar sin importar ni crear otra reunión',()=>{
  const refresh=vi.fn();render(<PreparationDeliveryNotice delivery={{...receipt,status:'missing'}} refresh={refresh}/>);
  expect(screen.getByRole('alert')).toHaveTextContent('No programes otra reunión');
  fireEvent.click(screen.getByRole('button',{name:'Actualizar preparación'}));expect(refresh).toHaveBeenCalledOnce();
});
it('el panel no oculta la ausencia al instructor ni revela un acuse al participante',()=>{
  const snapshot={can_manage:true,state:emptyStudioState(),preparation_delivery:{...receipt,status:'missing' as const}};
  const runtime={snapshot,refresh:vi.fn(),send:vi.fn()} as unknown as StudioRuntime;
  const view=render(<StudioRuntimeContext.Provider value={runtime}><StudioConductionPanel/></StudioRuntimeContext.Provider>);
  expect(screen.getByRole('alert')).toHaveTextContent('No se encontró');
  view.rerender(<StudioRuntimeContext.Provider value={{...runtime,snapshot:{...runtime.snapshot,can_manage:false}}}><StudioConductionPanel/></StudioRuntimeContext.Provider>);
  expect(screen.queryByRole('region')).not.toBeInTheDocument();expect(screen.queryByRole('alert')).not.toBeInTheDocument();expect(runtime.send).not.toHaveBeenCalled();
});
it('no inventa acuses para clientes anteriores ni anuncia una preparación modificada',()=>{
  const view=render(<PreparationDeliveryNotice refresh={vi.fn()}/>);expect(view.container).toBeEmptyDOMElement();
  view.rerender(<PreparationDeliveryNotice delivery={{...receipt,status:'modified',prepared_at:null}} refresh={vi.fn()}/>);
  expect(view.container).toBeEmptyDOMElement();
  view.rerender(<PreparationDeliveryNotice delivery={{...receipt,status:'unavailable',prepared_at:null}} refresh={vi.fn()}/>);
  expect(screen.getByRole('alert')).toHaveTextContent('No se pudo comprobar');
});
