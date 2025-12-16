import {useMemo, useState} from "react";
import "./App.css";

type ProductImage = {
	url: string;
	width: number | null;
	height: number | null;
};

type Snapshot = {
	url: string;
	title: string;
	selection: string;
	headings: string[];
	description: string;
	sliderImages: ProductImage[];
	descriptionImages: ProductImage[];
};

type CollectorResponse = {
	snapshot?: Snapshot;
	receivedAt?: number;
};

type Status = "idle" | "collecting" | "success" | "error";

const hasChromeApis = () =>
	typeof chrome !== "undefined" && !!chrome.tabs && !!chrome.tabs.query;

const queryActiveTab = () =>
	new Promise<chrome.tabs.Tab>((resolve, reject) => {
		chrome.tabs.query({active: true, currentWindow: true}, (tabs) => {
			const [tab] = tabs;
			const error = chrome.runtime.lastError;
			if (error || !tab) {
				reject(
					new Error(error?.message ?? "현재 활성화된 탭 정보를 가져오지 못했습니다."),
				);
				return;
			}
			resolve(tab);
		});
	});

const requestSnapshot = (tabId: number) =>
	new Promise<CollectorResponse>((resolve, reject) => {
		chrome.tabs.sendMessage(
			tabId,
			{type: "COLLECT_PRODUCT_INFO"},
			(response) => {
				const error = chrome.runtime.lastError;
				if (error) {
					reject(new Error(error.message));
					return;
				}

				if (!response) {
					reject(new Error("콘텐츠 스크립트 응답을 받지 못했습니다."));
					return;
				}

				resolve(response as CollectorResponse);
			},
		);
	});

function App() {
	const [status, setStatus] = useState<Status>("idle");
	const [message, setMessage] = useState("");
	const [snapshot, setSnapshot] = useState<Snapshot | null>(null);

	const statusText = useMemo(() => {
		if (message) {
			return message;
		}

		switch (status) {
			case "collecting":
				return "현재 페이지를 스캔하고 있습니다.";
			case "success":
				return "페이지 정보를 불러왔어요.";
			case "error":
				return "수집 중 에러가 발생했습니다.";
			default:
				return "현재 탭에서 상품 데이터 조각을 가져옵니다.";
		}
	}, [message, status]);

	const handleCollect = async () => {
		if (!hasChromeApis()) {
			setStatus("error");
			setMessage("Chrome 확장 프로그램 팝업에서만 실행할 수 있습니다.");
			return;
		}

		setStatus("collecting");
		setMessage("");
		setSnapshot(null);

		try {
			const tab = await queryActiveTab();
			if (tab.id == null) {
				throw new Error("탭 ID가 없어 메시지를 전송할 수 없습니다.");
			}

			const response = await requestSnapshot(tab.id);
			if (!response.snapshot) {
				throw new Error("페이지에서 수집된 데이터가 없습니다.");
			}

			setSnapshot({
				url: response.snapshot.url,
				title: response.snapshot.title,
				selection: response.snapshot.selection,
				description: response.snapshot.description,
				headings: response.snapshot.headings ?? [],
				sliderImages: response.snapshot.sliderImages ?? [],
				descriptionImages: response.snapshot.descriptionImages ?? [],
			});
			setStatus("success");
		} catch (error) {
			console.error(error);
			setStatus("error");
			setMessage(
				error instanceof Error
					? error.message
					: "알 수 없는 이유로 수집에 실패했습니다.",
			);
		}
	};

	const handleLogoClick = () => {

	};

	return (
		<main className="popup-shell">
			<header className="hero">
				<button
					type="button"
					className="logo-button"
					onClick={handleLogoClick}
					aria-label="WYA Collector 로고"
				>
					WYA
				</button>

				<div className="hero-copy">
					<p className="title">WYA 상품 수집기</p>
					<p className="subtitle">
						로고를 누르고 &ldquo;상품 수집하기&rdquo; 버튼을 눌러 현재 탭의
						콘텐츠에 접근하세요.
					</p>
				</div>
			</header>

			<section className="actions">
				<button
					type="button"
					className="collect-button"
					onClick={handleCollect}
					disabled={status === "collecting"}
				>
					{status === "collecting" ? "수집 중..." : "상품 수집하기"}
				</button>
				<p className={`status status-${status}`}>{statusText}</p>
			</section>

			{snapshot && (
				<section className="snapshot-card">
					<div className="snapshot-header">
						<span className="snapshot-label">최근 수집 결과</span>
						<span className="snapshot-url" title={snapshot.url}>
              {snapshot.url}
            </span>
					</div>
					<dl>
						<dt>페이지 제목</dt>
						<dd>{snapshot.title || "제목 정보를 찾지 못했습니다."}</dd>

						{snapshot.headings.length > 0 && (
							<>
								<dt>헤더</dt>
								<dd>
									<ul className="heading-list">
										{snapshot.headings.map((heading) => (
											<li key={heading}>{heading}</li>
										))}
									</ul>
								</dd>
							</>
						)}

						{snapshot.selection && (
							<>
								<dt>선택 영역</dt>
								<dd>{snapshot.selection}</dd>
							</>
						)}

						{snapshot.description && (
							<>
								<dt>본문 요약</dt>
								<dd>{snapshot.description}</dd>
							</>
						)}

						{snapshot.sliderImages.length > 0 && (
							<>
								<dt>슬라이드 이미지</dt>
								<dd>
									<ul className="image-grid">
										{snapshot.sliderImages.map((image, index) => (
											<li key={image.url}>
												<div className="image-thumb">
													<img
														src={image.url}
														alt={`슬라이드 이미지 ${index + 1}`}
													/>
												</div>
												<span className="image-meta">
														{image.width && image.height
															? `${image.width} x ${image.height}`
															: "크기 정보 없음"}
													</span>
											</li>
										))}
									</ul>
								</dd>
							</>
						)}

						{snapshot.descriptionImages.length > 0 && (
							<>
								<dt>상세 설명 이미지</dt>
								<dd>
									<ul className="image-grid">
										{snapshot.descriptionImages.map((image, index) => (
											<li key={`${image.url}-${index}`}>
												<div className="image-thumb">
													<img
														src={image.url}
														alt={`상세 이미지 ${index + 1}`}
													/>
												</div>
												<span className="image-meta">
														{image.width && image.height
															? `${image.width} x ${image.height}`
															: "크기 정보 없음"}
													</span>
											</li>
										))}
									</ul>
								</dd>
							</>
						)}
					</dl>
				</section>
			)}
		</main>
	);
}

export default App;
