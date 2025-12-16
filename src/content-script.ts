const sanitizeText = (value: string | null | undefined) =>
	(value ?? "").replace(/\s+/g, " ").trim();

const normalizeUrl = (value?: string | null) => {
	if (!value) return null;
	const trimmed = value.trim();
	if (!trimmed) return null;
	if (trimmed.startsWith("data:")) {
		return trimmed;
	}
	try {
		return new URL(trimmed, window.location.href).href;
	} catch {
		return null;
	}
};

type ImageSnapshot = {
	url: string;
	width: number | null;
	height: number | null;
};

type ImageBuckets = {
	sliderImages: ImageSnapshot[];
	descriptionImages: ImageSnapshot[];
};

const parseDimension = (value?: string | null) => {
	if (!value) return null;
	const numeric = Number.parseInt(value.replace(/[^\d]/g, ""), 10);
	return Number.isFinite(numeric) && numeric > 0 ? numeric : null;
};

const upgradeSliderUrl = (url: string) =>
	url.includes("220x220") ? url.replace(/220x220/g, "1000x1000") : url;

const hasClassWithPrefix = (element: Element, prefix: string) =>
	Array.from(element.classList).some((className) => className.startsWith(prefix));

const findSectionsByPrefix = (root: HTMLElement, prefix: string) =>
	Array.from(root.querySelectorAll<HTMLElement>("*")).filter((node) =>
		hasClassWithPrefix(node, prefix),
	);


const loadImageSize = (url: string, timeout = 4000) =>
	new Promise<{ width: number; height: number } | null>((resolve) => {
		const image = new Image();
		image.referrerPolicy = "no-referrer";

		let settled = false;
		const finish = (result: { width: number; height: number } | null) => {
			if (settled) return;
			settled = true;
			clearTimeout(timer);
			resolve(result);
		};

		const timer = window.setTimeout(() => finish(null), timeout);

		image.onload = () =>
			finish({width: image.naturalWidth, height: image.naturalHeight});
		image.onerror = () => finish(null);
		image.src = url;
	});

const readFallbackSize = (img: HTMLImageElement) => ({
	width:
		(img.naturalWidth && img.naturalWidth > 0 ? img.naturalWidth : null) ??
		parseDimension(img.getAttribute("width")) ??
		parseDimension(img.getAttribute("data-width")),
	height:
		(img.naturalHeight && img.naturalHeight > 0 ? img.naturalHeight : null) ??
		parseDimension(img.getAttribute("height")) ??
		parseDimension(img.getAttribute("data-height")),
});

const collectImagesFromSections = async (
	sections: HTMLElement[],
	options?: {
		urlTransform?: (url: string) => string;
		loadTransformedSize?: boolean;
	},
) => {
	const images: ImageSnapshot[] = [];
	const seen = new Set<string>();

	for (const section of sections) {
		const nodes = Array.from(section.querySelectorAll<HTMLImageElement>("img"));
		for (const img of nodes) {
			const candidates = [
				img.currentSrc,
				img.getAttribute("src"),
				img.getAttribute("data-src"),
				img.getAttribute("data-image-url"),
				img.getAttribute("data-image-path"),
			];

			let normalizedUrl: string | null = null;
			for (const candidate of candidates) {
				const normalized = normalizeUrl(candidate);
				if (normalized) {
					normalizedUrl = options?.urlTransform
						? options.urlTransform(normalized)
						: normalized;
					break;
				}
			}

			if (!normalizedUrl || seen.has(normalizedUrl)) {
				continue;
			}

			let width: number | null = null;
			let height: number | null = null;

			if (options?.loadTransformedSize) {
				const remote = await loadImageSize(normalizedUrl);
				if (remote) {
					width = remote.width;
					height = remote.height;
				}
			}

			if (width == null || height == null) {
				const fallback = readFallbackSize(img);
				width = fallback.width;
				height = fallback.height;
			}

			seen.add(normalizedUrl);
			images.push({url: normalizedUrl, width, height});
		}
	}

	return images;
};

const collectAliExpressImages = async (): Promise<ImageBuckets> => {
	const container = document.querySelector<HTMLElement>(".pdp-body-top-left");
	if (!container) {
		return {sliderImages: [], descriptionImages: []};
	}

	const sliderSections = findSectionsByPrefix(container, "slider--wrap")
	const descriptionSections = findSectionsByPrefix(container, "description--wrap")

	const [sliderImages, descriptionImages] = await Promise.all([
		collectImagesFromSections(sliderSections, {
			urlTransform: upgradeSliderUrl,
			loadTransformedSize: true,
		}),
		collectImagesFromSections(descriptionSections),
	]);

	return {sliderImages, descriptionImages};
};

const collectPageSnapshot = async () => {
	const selection = sanitizeText(window.getSelection()?.toString());
	const headings = Array.from(
		document.querySelectorAll<HTMLElement>("h1, h2, [data-product-name]"),
	)
		.map((node) => sanitizeText(node.textContent))
		.filter(Boolean)
		.slice(0, 5);

	const description = sanitizeText(document.body?.innerText?.slice(0, 800));
	const {sliderImages, descriptionImages} = await collectAliExpressImages();

	return {
		url: window.location.href,
		title: document.title,
		selection,
		headings,
		description,
		sliderImages,
		descriptionImages,
	};
};

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
	if (message?.type === "COLLECT_PRODUCT_INFO") {
		collectPageSnapshot()
			.then((snapshot) =>
				sendResponse({snapshot, receivedAt: Date.now()}),
			)
			.catch((error) => {
				console.error(error);
				sendResponse({error: error?.message ?? "COLLECT_ERROR"});
			});
		return true;
	}
	return false;
});
