const puppeteer = require('puppeteer');

// Function to scrape homepage for all live matches
async function scrapeHomepage() {
    let browser;
    try {
        console.log('Starting homepage scrape with Puppeteer...');
        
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
        await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
        
        console.log('Navigating to homepage...');
        await page.goto('https://socoliveeio.com/', { 
            waitUntil: 'networkidle2',
            timeout: 30000 
        });

        // Wait for content to load
        await new Promise(resolve => setTimeout(resolve, 3000));

        // Extract all match data
        const matches = await page.evaluate(() => {
            const matchData = [];
            
            // Find all links that contain /room/
            const roomLinks = document.querySelectorAll('a[href*="/room/"]');
            
            roomLinks.forEach((link, index) => {
                const href = link.getAttribute('href');
                const roomIdMatch = href.match(/\/room\/(\d+)/);
                
                if (roomIdMatch) {
                    const roomId = roomIdMatch[1];
                    const scheduleIdMatch = href.match(/scheduleId=(\d+)/);
                    const scheduleId = scheduleIdMatch ? scheduleIdMatch[1] : '';
                    
                    // Get match title from h4
                    const titleElement = link.querySelector('h4.ellipsis');
                    const title = titleElement ? titleElement.textContent.trim() : '';
                    
                    // Get BLV name from span.name inside h5.bottom-title
                    const nameElement = link.querySelector('h5.bottom-title span.name, .bottom-title span.name, span.name');
                    const blvName = nameElement ? nameElement.textContent.trim() : '';
                    
                    // Get viewers - look for all spans in .num and get the last one
                    const numContainer = link.querySelector('.num, span.num');
                    let viewers = '';
                    if (numContainer) {
                        const spans = numContainer.querySelectorAll('span');
                        if (spans.length > 0) {
                            viewers = spans[spans.length - 1].textContent.trim();
                        }
                    }
                    
                    // Get status
                    const statusElement = link.querySelector('.living, .live');
                    const status = statusElement ? 'Live' : '';
                    
                    // Get league info
                    const leagueElement = link.querySelector('.league, .tournament, [class*="league"]');
                    const league = leagueElement ? leagueElement.textContent.trim() : '';
                    
                    // Get image URL - prioritize data-src over src (src might be placeholder)
                    const imgElement = link.querySelector('img.live-cover, img.fm');
                    let thumbnail = '';
                    if (imgElement) {
                        // Try data-src first (actual image), then data-src-backup, then src as fallback
                        thumbnail = imgElement.getAttribute('data-src') || 
                                  imgElement.getAttribute('data-src-backup') || 
                                  imgElement.getAttribute('src') || '';
                        
                        // Skip if it's the default placeholder image
                        if (thumbnail.includes('live-cover.png')) {
                            // Try to get the backup URL instead
                            thumbnail = imgElement.getAttribute('data-src-backup') || thumbnail;
                        }
                    }
                    
                    // Only add if we have title or blvName
                    if (title || blvName) {
                        matchData.push({
                            roomId: roomId,
                            scheduleId: scheduleId,
                            title: title || `Room ${roomId}`,
                            blvName: blvName,
                            viewers: viewers,
                            status: status,
                            league: league,
                            thumbnail: thumbnail,
                            href: href
                        });
                    }
                }
            });
            
            return matchData;
        });

        // Process and format the data
        const formattedMatches = matches.map((match, index) => ({
            id: index + 1,
            roomId: match.roomId,
            scheduleId: match.scheduleId,
            title: match.title,
            blvName: match.blvName,
            viewers: match.viewers,
            status: match.status,
            league: match.league,
            thumbnail: match.thumbnail,
            roomUrl: `https://socoliveeio.com/room/${match.roomId}${match.scheduleId ? '?scheduleId=' + match.scheduleId : ''}`,
            videoApiUrl: `http://localhost:3000/api/room/${match.roomId}/video`,
            extractedAt: new Date().toISOString()
        }));

        // Remove duplicates based on roomId
        const uniqueMatches = [];
        const seenRoomIds = new Set();
        
        for (const match of formattedMatches) {
            if (!seenRoomIds.has(match.roomId)) {
                seenRoomIds.add(match.roomId);
                uniqueMatches.push(match);
            }
        }

        console.log(`Successfully scraped ${uniqueMatches.length} matches from homepage`);
        
        await browser.close();
        
        return {
            lastUpdated: new Date().toISOString(),
            totalMatches: uniqueMatches.length,
            data: uniqueMatches
        };

    } catch (error) {
        console.error('Error scraping homepage:', error.message);
        console.error('Stack:', error.stack);
        if (browser) {
            try {
                await browser.close();
            } catch (closeError) {
                console.error('Error closing browser:', closeError.message);
            }
        }
        throw error;
    }
}

module.exports = { scrapeHomepage };
