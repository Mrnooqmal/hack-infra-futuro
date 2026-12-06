import { Mic, MicOff, Paperclip, SendHorizontal } from 'lucide-react';
import { useState, type FormEvent, type KeyboardEvent } from 'react';
import { DOCUMENT_UPLOAD } from '../../constants/caseFile';
import { TEXTS } from '../../constants/texts';
import { useSpeechInput } from '../../hooks/useSpeechInput';
import { IconButton, Textarea } from '../ui';
import styles from './Composer.module.css';

type ComposerProps = {
  sending: boolean;
  onSend: (text: string) => void;
  onFiles: (files: FileList) => void;
};

export const Composer = ({ sending, onSend, onFiles }: ComposerProps) => {
  const [text, setText] = useState('');
  const speech = useSpeechInput(setText);

  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    if (!text.trim() || sending) return;
    speech.stop();
    onSend(text);
    setText('');
  };

  const handleKey = (event: KeyboardEvent<HTMLFormElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) submit(event);
  };

  const micLabel = !speech.supported
    ? TEXTS.caseFile.micUnsupported
    : speech.listening
      ? TEXTS.caseFile.micStop
      : TEXTS.caseFile.micStart;

  return (
    <form className={styles.composer} onSubmit={submit} onKeyDown={handleKey}>
      {(speech.listening || speech.failed) && (
        <p className={styles.status} role="status">
          {speech.failed ? TEXTS.caseFile.micFailed : TEXTS.caseFile.listening}
        </p>
      )}
      <div className={styles.row}>
        <label className={styles.attach} title={TEXTS.caseFile.attach}>
          <Paperclip aria-hidden className={styles.icon} />
          <span className="visually-hidden">{TEXTS.caseFile.attach}</span>
          <input
            type="file"
            className="visually-hidden"
            accept={DOCUMENT_UPLOAD.accept}
            multiple
            onChange={(event) => {
              if (event.target.files?.length) onFiles(event.target.files);
              event.target.value = '';
            }}
          />
        </label>
        <Textarea
          className={styles.input}
          label={TEXTS.caseFile.composerLabel}
          placeholder={TEXTS.caseFile.composerPlaceholder}
          value={text}
          onChange={setText}
          rows={1}
        />
        <IconButton
          variant="ghost"
          label={micLabel}
          aria-pressed={speech.listening}
          disabled={!speech.supported}
          className={speech.listening ? styles.listening : undefined}
          icon={speech.listening ? <MicOff aria-hidden /> : <Mic aria-hidden />}
          onClick={speech.listening ? speech.stop : speech.start}
        />
        <IconButton
          type="submit"
          variant="ghost"
          label={TEXTS.caseFile.send}
          disabled={!text.trim() || sending}
          className={styles.send}
          icon={<SendHorizontal aria-hidden />}
        />
      </div>
    </form>
  );
};
