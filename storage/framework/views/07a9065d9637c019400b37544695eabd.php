

<?php $__env->startSection('title', 'Application logs'); ?>

<?php $__env->startSection('content'); ?>
<h1>Application logs</h1>
<p class="muted">View recent log output written to this app's <code>storage/logs</code> folder. Hosting-provider and other external service logs are not available here. Log entries may contain sensitive information; this page is restricted to administrators.</p>

<section class="card mb-3">
    <h2 class="h5">Logging status for this running instance</h2>
    <dl class="mb-0">
        <dt>Active channel</dt>
        <dd><code><?php echo e($loggingChannel); ?></code></dd>
        <?php if($loggingChannel === 'stack'): ?>
            <dt>Stack channels</dt>
            <dd><code><?php echo e(implode(', ', (array) $stackChannels)); ?></code></dd>
        <?php endif; ?>
        <dt>Log folder</dt>
        <dd><?php echo e($logDirectoryExists ? 'Present' : 'Missing'); ?>; <?php echo e($logDirectoryWritable ? 'writable' : 'not writable'); ?></dd>
    </dl>
</section>

<?php if($logs): ?>
    <form method="GET" action="<?php echo e(route('admin.logs')); ?>" class="card">
        <label for="log-file">Log file</label>
        <div class="d-flex gap-2 align-items-center">
            <select id="log-file" name="file" class="form-select">
                <?php $__currentLoopData = $logs; $__env->addLoop($__currentLoopData); foreach($__currentLoopData as $log): $__env->incrementLoopIndices(); $loop = $__env->getLastLoop(); ?>
                    <option value="<?php echo e($log['name']); ?>" <?php if($selectedLog && $selectedLog['name'] === $log['name']): echo 'selected'; endif; ?>>
                        <?php echo e($log['name']); ?> (<?php echo e(number_format($log['size'])); ?> bytes)
                    </option>
                <?php endforeach; $__env->popLoop(); $loop = $__env->getLastLoop(); ?>
            </select>
            <button type="submit" class="btn btn-success">View</button>
        </div>
    </form>

    <?php if($truncated): ?>
        <div class="alert alert-info" role="status">Showing only the most recent <?php echo e(number_format(300)); ?> lines, with a maximum read of 512 KB.</div>
    <?php endif; ?>

    <section class="card mt-3">
        <h2 class="h5"><?php echo e($selectedLog['name']); ?></h2>
        <pre class="mb-0" style="max-height: 65vh; overflow: auto; white-space: pre-wrap; overflow-wrap: anywhere;"><?php echo e($content !== '' ? $content : 'This log file is empty.'); ?></pre>
    </section>
<?php else: ?>
    <div class="alert alert-info" role="status">
        No .log files were found in this running instance's <code>storage/logs</code> folder.
        <?php if(! $logDirectoryExists || ! $logDirectoryWritable): ?>
            Check the deployment's storage-folder setup and write permissions.
        <?php else: ?>
            A 502 in the web-server access log is not a Laravel log entry. Confirm the active channel above includes <code>single</code>, then reproduce the error on this instance. Render instances have separate temporary filesystems, so the request and this page must reach the same instance for local files to be visible.
        <?php endif; ?>
    </div>
<?php endif; ?>
<?php $__env->stopSection(); ?>

<?php echo $__env->make('layouts.app', array_diff_key(get_defined_vars(), ['__data' => 1, '__path' => 1]))->render(); ?><?php /**PATH C:\Users\Atheena\Desktop\capstone_prototype\mindcare-ai-chatbot\resources\views/admin/logs.blade.php ENDPATH**/ ?>