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
	url.includes("220x220") ? url.replace(/220x220/g, "960x960") : url;

const hasClassWithPrefix = (element: Element, prefix: string) =>
	Array.from(element.classList).some((className) => className.startsWith(prefix));

const findSectionsByPrefix = (root: HTMLElement, prefix: string) =>
	Array.from(root.querySelectorAll<HTMLElement>("*")).filter((node) =>
		hasClassWithPrefix(node, prefix),
	);

const filterOutSections = (
	sections: HTMLElement[],
	excluded: HTMLElement[],
) =>
	sections.filter(
		(section) =>
			!excluded.some(
				(target) => target === section || target.contains(section),
			),
	);

const collectImagesFromSections = (
	sections: HTMLElement[],
	urlTransform?: (url: string) => string,
): ImageSnapshot[] => {
	const images: ImageSnapshot[] = [];
	const seen = new Set<string>();
	console.log('sections', sections)
	sections.forEach((section) => {
		section.querySelectorAll<HTMLImageElement>("img").forEach((img) => {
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
					normalizedUrl = urlTransform ? urlTransform(normalized) : normalized;
					break;
				}
			}
			if (!normalizedUrl || seen.has(normalizedUrl)) {
				return;
			}

			console.log('img.naturalWidth', img.naturalWidth)
			const width =
				(img.naturalWidth && img.naturalWidth > 0 ? img.naturalWidth : null) ??
				parseDimension(img.getAttribute("width")) ??
				parseDimension(img.getAttribute("data-width"));
			const height =
				(img.naturalHeight && img.naturalHeight > 0
					? img.naturalHeight
					: null) ??
				parseDimension(img.getAttribute("height")) ??
				parseDimension(img.getAttribute("data-height"));

			seen.add(normalizedUrl);
			images.push({url: normalizedUrl, width, height});
		});
	});

	return images;
};

const collectAliExpressImages = (): ImageBuckets => {
	const container = document.querySelector<HTMLElement>(".pdp-body-top-left");
	if (!container) {
		return {sliderImages: [], descriptionImages: []};
	}

	// const reviewSections = findSectionsByPrefix(container, "review--wrap");

	const sliderSections = findSectionsByPrefix(container, "slider--wrap");
	const descriptionSections = findSectionsByPrefix(container, "description--wrap");
	console.log('sliderSections', sliderSections)
	// const sliderSections = filterOutSections(
	// 	findSectionsByPrefix(container, "slider--wrap"),
	// 	reviewSections,
	// );
	// const descriptionSections = filterOutSections(
	// 	findSectionsByPrefix(container, "description--wrap"),
	// 	reviewSections,
	// );

	return {
		sliderImages: collectImagesFromSections(sliderSections, upgradeSliderUrl),
		descriptionImages: collectImagesFromSections(descriptionSections),
	};
};

const collectPageSnapshot = () => {
	const selection = sanitizeText(window.getSelection()?.toString());
	const headings = Array.from(
		document.querySelectorAll<HTMLElement>("h1, h2, [data-product-name]"),
	)
		.map((node) => sanitizeText(node.textContent))
		.filter(Boolean)
		.slice(0, 5);

	const description = sanitizeText(document.body?.innerText?.slice(0, 800));

	const {sliderImages, descriptionImages} = collectAliExpressImages();

	console.log('sliderImages', sliderImages)
	console.log('descriptionImages', descriptionImages)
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
		sendResponse({snapshot: collectPageSnapshot(), receivedAt: Date.now()});
	}
});
