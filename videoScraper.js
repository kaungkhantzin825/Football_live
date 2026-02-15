const puppeteer = require('puppeteer');

// Function to scrape video data from room page
async function scrapeVideoData(roomId, scheduleId = '') {
    let browser;
    try {
        console.log(`Starting video scrape for room: ${roomId}`);
        
        const url = scheduleId ? 
            `https://socoliveeio.com/room/${roomId}?scheduleId=${scheduleId}` : 
            `https://socoliveeio.com/room/${roomId}`;

        // Launch browser
        browser = await puppeteer.launch({
            headless: 'new',
            args: [
                '--no-sandbox',
                '--disable-setuid-sandbox',
                '--disable-dev-shm-usage',
                '--disable-accelerated-2d-canvas',
                '--disable-gpu'
            ]
        });

        const page = await browser.newPage();
        
        // Set user agent
        await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
        
        // Track network requests to capture video URLs
        const videoUrls = [];
        const m3u8Urls = [];
        const streamUrls = [];
        
        page.on('request', request => {
            const url = request.url();
            
            // Capture M3U8 playlist URLs
            if (url.includes('.m3u8')) {
                m3u8Urls.push(url);
                console.log('Found M3U8:', url);
            }
            
            // Capture video file URLs
            if (url.includes('.mp4') || url.includes('.webm') || url.includes('.ts')) {
                videoUrls.push(url);
                console.log('Found video URL:', url);
            }
            
            // Capture FLV streaming URLs (most important!)
            if (url.includes('.flv') || (url.includes('stream') && url.includes('scstream.net'))) {
                streamUrls.push(url);
                console.log('Found FLV stream URL:', url);
            }
        });

        // Navigate to the page
        console.log(`Navigating to: ${url}`);
        await page.goto(url, { 
            waitUntil: 'domcontentloaded', // Changed from 'networkidle2' for faster loading
            timeout: 60000 // Increased timeout to 60 seconds
        });

        // Wait for video element to load
        await new Promise(resolve => setTimeout(resolve, 5000)); // Wait 5 seconds for video to load

        // Extract video data from the page
        const videoData = await page.evaluate(() => {
            const data = {
                videoElements: [],
                iframeUrls: [],
                embedUrls: [],
                matchInfo: {},
                scripts: []
            };

            // Find all video elements
            const videos = document.querySelectorAll('video');
            videos.forEach((video, index) => {
                data.videoElements.push({
                    index: index,
                    src: video.src || '',
                    currentSrc: video.currentSrc || '',
                    poster: video.poster || '',
                    sources: Array.from(video.querySelectorAll('source')).map(s => ({
                        src: s.src,
                        type: s.type
                    }))
                });
            });

            // Find all iframes (video might be embedded)
            const iframes = document.querySelectorAll('iframe');
            iframes.forEach(iframe => {
                if (iframe.src) {
                    data.iframeUrls.push(iframe.src);
                }
            });

            // Find embed elements
            const embeds = document.querySelectorAll('embed, object');
            embeds.forEach(embed => {
                const src = embed.getAttribute('src') || embed.getAttribute('data');
                if (src) {
                    data.embedUrls.push(src);
                }
            });

            // Extract match information
            data.matchInfo = {
                title: document.querySelector('.match-title, h1, h2')?.textContent?.trim() || '',
                teams: document.querySelector('.teams, .match-teams')?.textContent?.trim() || '',
                score: document.querySelector('.score, .ti-so')?.textContent?.trim() || '',
                status: document.querySelector('.status, .live')?.textContent?.trim() || ''
            };

            // Look for video URLs in script tags
            const scripts = document.querySelectorAll('script');
            scripts.forEach(script => {
                const content = script.textContent || '';
                // Look for common video URL patterns
                const m3u8Match = content.match(/https?:\/\/[^\s"']+\.m3u8[^\s"']*/g);
                const mp4Match = content.match(/https?:\/\/[^\s"']+\.mp4[^\s"']*/g);
                const streamMatch = content.match(/https?:\/\/[^\s"']+(?:stream|live|hls)[^\s"']*/g);
                
                if (m3u8Match || mp4Match || streamMatch) {
                    data.scripts.push({
                        m3u8: m3u8Match || [],
                        mp4: mp4Match || [],
                        stream: streamMatch || []
                    });
                }
            });

            return data;
        });

        // Combine all found URLs
        const result = {
            roomId: roomId,
            scheduleId: scheduleId,
            url: url,
            extractedAt: new Date().toISOString(),
            
            // Video sources
            videoSources: {
                m3u8Urls: [...new Set(m3u8Urls)],
                videoUrls: [...new Set(videoUrls)],
                streamUrls: [...new Set(streamUrls)],
                videoElements: videoData.videoElements,
                iframeUrls: videoData.iframeUrls,
                embedUrls: videoData.embedUrls,
                scriptUrls: videoData.scripts
            },
            
            // Match information
            matchInfo: videoData.matchInfo,
            
            // Page screenshot (optional)
            hasVideo: videoData.videoElements.length > 0 || m3u8Urls.length > 0 || videoUrls.length > 0
        };

        console.log(`Video scrape completed for room ${roomId}`);
        console.log(`Found ${m3u8Urls.length} M3U8 URLs, ${videoUrls.length} video URLs`);

        await browser.close();
        return result;

    } catch (error) {
        console.error(`Error scraping video for room ${roomId}:`, error.message);
        if (browser) {
            await browser.close();
        }
        throw error;
    }
}

module.exports = { scrapeVideoData };
