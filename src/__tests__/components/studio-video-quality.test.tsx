import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useStudioVideoQuality } from '../../components/learning-live/instructor/useStudioVideoQuality';
import { StudioVideoQualitySetting } from '../../components/learning-live/instructor/StudioVideoQualitySetting';
import { studioFrameUrl } from '../../components/learning-live/instructor/studio-frame-url';
import { StudioMediaContext, type StudioMediaRuntime } from '../../components/learning-live/instructor/StudioMediaContext';

beforeEach(() => localStorage.clear());
describe('calidad de video de la llamada', () => {
  it('usa alta calidad por omisión y recuerda la elección de este equipo', () => {
    const first = renderHook(() => useStudioVideoQuality());
    expect(first.result.current[0]).toBe('high');
    act(() => first.result.current[1]('compatible'));
    expect(renderHook(() => useStudioVideoQuality()).result.current[0]).toBe('compatible');
    localStorage.setItem('soflia.studio.videoQuality', 'otra');
    expect(renderHook(() => useStudioVideoQuality()).result.current[0]).toBe('high');
  });
  it('sirve la variante aislada solo en alta calidad', () => {
    expect(studioFrameUrl('soflia-zoom://meeting/index.html', 'high')).toBe('soflia-zoom://meeting/hq/index.html');
    expect(studioFrameUrl('soflia-zoom://meeting/index.html', 'compatible')).toBe('soflia-zoom://meeting/index.html');
  });
  it('permite cambiar a compatible si un video aparece en negro', () => {
    const setVideoQuality = vi.fn();
    render(<StudioMediaContext.Provider value={{ programAudioAvailable: true, videoQuality: 'high', setVideoQuality } as unknown as StudioMediaRuntime}><StudioVideoQualitySetting /></StudioMediaContext.Provider>);
    expect(screen.getByRole('radio', { name: /Alta/ })).toBeChecked();
    fireEvent.click(screen.getByRole('radio', { name: /Compatible/ }));
    expect(setVideoQuality).toHaveBeenCalledWith('compatible');
  });
});
