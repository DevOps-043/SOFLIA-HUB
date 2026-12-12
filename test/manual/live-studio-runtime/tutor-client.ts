type TutorRequest = {
  contents: { parts: { text: string }[] }[];
  config: { abortSignal: AbortSignal };
};

async function* generateContentStream({ contents, config }: TutorRequest) {
  config.abortSignal.throwIfAborted();
  const question = contents.at(-1)?.parts[0]?.text ?? '';
  const guidance = /ejemplo/i.test(question)
    ? 'Por ejemplo, muestra dos respuestas a la misma pregunta y pide al grupo que compare cuál usaría y por qué.'
    : 'Empieza con una tarea concreta. ¿Qué debería poder hacer tu grupo al terminar y cómo sabrías si lo consiguió?';

  yield { text: 'Respuesta de prueba. ' };
  config.abortSignal.throwIfAborted();
  yield { text: guidance };
}

/** Proveedor local para probar el chat privado sin credenciales ni llamadas externas. */
export async function getGenAiClient() {
  return { models: { generateContentStream } };
}
