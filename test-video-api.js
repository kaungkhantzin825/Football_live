// Simple test script to demonstrate video API usage
const axios = require('axios');

async function testVideoAPI() {
    try {
        console.log('Testing Video API...\n');
        
        // Test with room 534219
        const roomId = '534219';
        const apiUrl = `http://localhost:3000/api/room/${roomId}/video`;
        
        console.log(`Fetching video data from: ${apiUrl}`);
        console.log('Please wait 10-30 seconds for Puppeteer to scrape...\n');
        
        const response = await axios.get(apiUrl, { timeout: 60000 });
        
        if (response.data.success) {
            console.log('✅ SUCCESS! Video data retrieved\n');
            
            const videoData = response.data.videoData;
            
            console.log('📺 VIDEO SOURCES FOUND:');
            console.log('='.repeat(60));
            
            // Display M3U8 URLs
            if (videoData.videoSources.m3u8Urls.length > 0) {
                console.log('\n🎬 M3U8 Streaming URLs:');
                videoData.videoSources.m3u8Urls.forEach((url, i) => {
                    console.log(`  ${i + 1}. ${url}`);
                });
            }
            
            // Display FLV/Video URLs
            if (videoData.videoSources.videoUrls.length > 0) {
                console.log('\n📹 Video File URLs:');
                videoData.videoSources.videoUrls.forEach((url, i) => {
                    console.log(`  ${i + 1}. ${url}`);
                });
            }
            
            // Display Stream URLs (including FLV)
            if (videoData.videoSources.streamUrls.length > 0) {
                console.log('\n🔴 Live Stream URLs:');
                const flvUrls = videoData.videoSources.streamUrls.filter(url => url.includes('.flv'));
                const otherUrls = videoData.videoSources.streamUrls.filter(url => !url.includes('.flv') && !url.includes('.css') && !url.includes('.js') && !url.includes('.png') && !url.includes('google-analytics'));
                
                if (flvUrls.length > 0) {
                    console.log('\n  ⭐ FLV Stream (Main Video):');
                    flvUrls.forEach(url => {
                        console.log(`     ${url}`);
                    });
                }
                
                if (otherUrls.length > 0) {
                    console.log('\n  Other Stream URLs:');
                    otherUrls.forEach((url, i) => {
                        console.log(`     ${i + 1}. ${url}`);
                    });
                }
            }
            
            // Display Video Elements
            if (videoData.videoSources.videoElements.length > 0) {
                console.log('\n🎥 Video Elements on Page:');
                videoData.videoSources.videoElements.forEach((video, i) => {
                    console.log(`  ${i + 1}. Source: ${video.src || video.currentSrc || 'N/A'}`);
                });
            }
            
            // Display Match Info
            console.log('\n⚽ MATCH INFORMATION:');
            console.log('='.repeat(60));
            console.log(`Room ID: ${videoData.roomId}`);
            console.log(`URL: ${videoData.url}`);
            console.log(`Has Video: ${videoData.hasVideo ? '✅ Yes' : '❌ No'}`);
            console.log(`Extracted At: ${videoData.extractedAt}`);
            
            console.log('\n' + '='.repeat(60));
            console.log('✅ Test completed successfully!');
            
        } else {
            console.log('❌ Failed to retrieve video data');
            console.log('Error:', response.data.message);
        }
        
    } catch (error) {
        console.error('❌ Error testing video API:');
        console.error(error.message);
        if (error.response) {
            console.error('Response:', error.response.data);
        }
    }
}

// Run the test
testVideoAPI();
