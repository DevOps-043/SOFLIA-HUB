type TutorRequest = { input: { role: string; content: string }[] };

async function* events(question: string, signal?: AbortSignal | null) {
  const guidance = /ejemplo/i.test(question)
    ? 'Por ejemplo, muestra dos respuestas a la misma pregunta y pide al grupo que compare cuál usaría y por qué.'
    : 'Empieza con una tarea concreta. ¿Qué debería poder hacer tu grupo al terminar y cómo sabrías si lo consiguió?';
  signal?.throwIfAborted();
  yield { type: 'response.output_text.delta', delta: 'Respuesta de prueba. ' };
  signal?.throwIfAborted();
  yield { type: 'response.output_text.delta', delta: guidance };
}

/** Proveedor local para probar el chat privado sin credenciales ni llamadas externas. */
export async function getOpenAI() {
  return { responses: { create: async (body: TutorRequest, options?: { signal?: AbortSignal | null }) => events(body.input.at(-1)?.content ?? '', options?.signal) } };
}
