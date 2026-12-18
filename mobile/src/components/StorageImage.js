import { useEffect, useState } from 'react';
import { Image } from 'expo-image';
import { signedUrl, MEDIA_BUCKET } from '../lib/api';

// በፋይል ማከማቻው (R2) ያለ ምስል — አጭር ጊዜ የሚሠራ ሊንክ ጠይቆ ያሳያል
export default function StorageImage({ path, bucket = MEDIA_BUCKET, style, ratio = 16 / 9 }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    let live = true;
    setUrl('');
    if (path) signedUrl(path, 3600, bucket).then((u) => live && setUrl(u));
    return () => {
      live = false;
    };
  }, [path, bucket]);
  if (!url) return null;
  return <Image source={{ uri: url }} style={[{ width: '100%', aspectRatio: ratio, borderRadius: 10 }, style]} contentFit="cover" />;
}
