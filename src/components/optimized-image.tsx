import type { ImageProps } from "next/image";

// Serve the original asset directly. This avoids Vercel Image Optimization
// transformations, which have a finite quota on the free plan.
export function OptimizedImage({ preload: eager, ...input }: ImageProps) {
  const { src, ...props } = input as Omit<ImageProps, "src"> & { src: string };
  return (
    // eslint-disable-next-line @next/next/no-img-element -- deliberate direct delivery to avoid transformation quota.
    <img
      {...props}
      src={src}
      loading={eager ? "eager" : props.loading ?? "lazy"}
      fetchPriority={eager ? "high" : props.fetchPriority}
      alt={props.alt}
    />
  );
}
