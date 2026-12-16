import type { ImageProps } from "next/image";

// Serve the original asset directly. This avoids Vercel Image Optimization
// transformations, which have a finite quota on the free plan.
export function OptimizedImage({ preload: eager, ...input }: ImageProps) {
  const { preload: _ignored, ...props } = input as ImageProps & { preload?: boolean };
  // eslint-disable-next-line @next/next/no-img-element -- deliberate direct delivery to avoid transformation quota.
  return (
    <img
      {...props}
      loading={eager ? "eager" : props.loading ?? "lazy"}
      fetchPriority={eager ? "high" : props.fetchPriority}
      alt={props.alt}
    />
  );
}
