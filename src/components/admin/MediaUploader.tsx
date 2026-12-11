'use client';

import { useEffect, useState, useRef } from 'react';
import { FaCloudUploadAlt, FaSpinner, FaCheck, FaTimes } from 'react-icons/fa';
import { extractImageFile, uploadMediaFile } from '@/lib/uploadMedia';
import { toast } from './Toaster';

type MediaUploaderProps = Readonly<{
    onUploadComplete?: (url: string) => void;
}>;

export default function MediaUploader({ onUploadComplete }: MediaUploaderProps) {
    const [isDragging, setIsDragging] = useState(false);
    const [isUploading, setIsUploading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const uploadingRef = useRef(false);

    const handleFile = async (file: File) => {
        if (uploadingRef.current) return;
        uploadingRef.current = true;
        setIsUploading(true);
        setError(null);
        setSuccess(false);

        try {
            const { url, filename } = await uploadMediaFile(file);
            setSuccess(true);
            toast(`${filename} is in the library`, { label: 'Uploaded' });
            if (onUploadComplete) {
                onUploadComplete(url);
            }

            // Reset success state after a delay to allow another upload
            setTimeout(() => setSuccess(false), 3000);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Upload failed');
        } finally {
            uploadingRef.current = false;
            setIsUploading(false);
        }
    };

    const handleFileRef = useRef(handleFile);
    useEffect(() => {
        handleFileRef.current = handleFile;
    });

    useEffect(() => {
        const onPaste = (event: ClipboardEvent) => {
            const file = extractImageFile(event.clipboardData);
            if (!file) return;
            event.preventDefault();
            void handleFileRef.current(file);
        };
        window.addEventListener('paste', onPaste);
        return () => window.removeEventListener('paste', onPaste);
    }, []);

    const onDragOver = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(true);
    };

    const onDragLeave = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
    };

    const onDrop = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);

        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            void handleFile(e.dataTransfer.files[0]);
        }
    };

    let state = (
        <>
            <FaCloudUploadAlt aria-hidden="true" className="text-2xl text-[var(--postcard-muted)]" />
            <span className="media-drop-title">{isDragging ? 'Drop it here' : 'Drop, paste, or choose an image or clip'}</span>
            <span className="media-drop-label">JPG, PNG, WebP, GIF, MP4 or WebM · up to 10 MB</span>
        </>
    );
    if (isUploading) {
        state = (
            <>
                <FaSpinner aria-hidden="true" className="text-xl text-[var(--postcard-rust)] animate-spin [animation-duration:700ms]" />
                <span className="media-drop-label">Uploading…</span>
            </>
        );
    } else if (success) {
        state = (
            <>
                <FaCheck aria-hidden="true" className="text-xl text-[var(--admin-success)]" />
                <span className="media-drop-label">Uploaded</span>
            </>
        );
    }

    return (
        <div className="w-full">
            <input
                type="file"
                ref={fileInputRef}
                className="hidden"
                accept="image/*,video/mp4,video/webm"
                onChange={(e) => {
                    if (e.target.files?.[0]) void handleFile(e.target.files[0]);
                }}
            />
            <button
                type="button"
                onDragOver={onDragOver}
                onDragLeave={onDragLeave}
                onDrop={onDrop}
                onClick={() => fileInputRef.current?.click()}
                aria-label="Upload an image or clip"
                className="media-drop w-full"
                data-dragging={isDragging || undefined}
                data-error={error ? true : undefined}
                data-done={success ? true : undefined}
            >
                {state}
            </button>
            {error && (
                <p role="alert" className="media-drop-label mt-3 flex items-center gap-2 !text-[var(--admin-danger)]">
                    <FaTimes aria-hidden="true" /> {error}
                </p>
            )}
        </div>
    );
}
