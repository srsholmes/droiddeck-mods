/** A character's face from the player's menu file, or their first letter. */
export function Face({ url, name, className = "" }: { url?: string; name: string; className?: string }) {
  if (url) return <img src={url} alt={name} className={className} />;
  return (
    <span role="img" aria-label={name} className={`flex items-center justify-center text-3xl font-bold text-white ${className}`}>
      {name.slice(0, 1)}
    </span>
  );
}
