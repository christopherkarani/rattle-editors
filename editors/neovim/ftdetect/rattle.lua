vim.filetype.add({ extension = { rt = 'rattle', antt = 'antt' } })

vim.api.nvim_create_autocmd('FileType', {
  pattern = { 'rattle', 'antt' },
  callback = function(args)
    pcall(vim.treesitter.start, args.buf)
    if vim.bo[args.buf].filetype == 'rattle' then
      vim.bo[args.buf].commentstring = '// %s'
    else
      vim.bo[args.buf].commentstring = '-- %s'
    end
  end,
})
